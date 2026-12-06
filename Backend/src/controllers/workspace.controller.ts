import type { Response } from "express";
import type { AuthenticatedRequest } from "../middleware/auth.middleware.ts";
import Workspace from "../models/workspace.model.ts";
import User from "../models/user.model.ts";
import { verifyInviteToken } from "../utils/tokens.ts";
import sendEmail from "../utils/sendEmail.ts";
import generateInviteCode from "../utils/generateInviteCode.ts";
import Invitation from "../models/invitation.model.ts";
import { normalizeEmail } from "../utils/normalizeEmail.ts";

export const createWorkspace = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  const userId = req.user?.id;
  const { workspaceName } = req.body as { workspaceName?: string };

  if (!userId) {
    return res.status(401).json({
      status: "error",
      code: "AUTH_FAILED",
      isAuthenticated: false,
      message: "Unauthorized",
    });
  }
  const name = typeof workspaceName === "string" ? workspaceName?.trim() : "";

  //duplicate workspace name for same user
  const isDuplicate = await Workspace.exists({
    owner: userId,
    name: workspaceName,
  });

  if (isDuplicate) {
    return res.status(409).json({
      status: "error",
      code: "WORKSPACE_NAME_TAKEN",
      message: "You already have a workspace with this name.",
    });
  }

  if (name.length < 3 || name.length > 50) {
    return res.status(400).json({
      status: "error",
      code: "INVALID_WORKSPACE_NAME",
      message: "Workspace name must be between 3 and 50 characters.",
    });
  }
  try {
    const newWorkspace = await Workspace.create({
      name,
      owner: userId,
      members: [{ user: userId, role: "owner" }],
    });

    const populatedWorkspace = await Workspace.findById(newWorkspace._id)
      .populate("owner", "name email")
      .populate("members.user", "name email");

    await User.updateOne(
      { _id: userId },
      {
        $addToSet: { workspace: newWorkspace._id },
        $set: { lastActiveWorkspace: newWorkspace._id },
      },
    );

    return res.status(201).json({
      status: "success",
      code: "WORKSPACE_CREATED",
      workspace: populatedWorkspace,
      message: "Workspace created successfully",
    });
  } catch (error) {
    console.error("createWorkspace failed:", error);
    return res.status(500).json({
      status: "error",
      code: "INTERNAL_ERROR",
      message: "Something went wrong. Please try again.",
    });
  }
};

export const getMyWorkspace = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  const userId = req.user?.id;

  if (!userId) {
    return res.status(401).json({
      status: "error",
      code: "AUTH_FAILED",
      isAuthenticated: false,
      message: "Unauthorized",
    });
  }

  const user = await User.findOne({ _id: userId }, { lastActiveWorkspace: 1 });

  const myWorkspace = await Workspace.find({ _id: user?.lastActiveWorkspace })
    .populate("members.user", "name email")
    .populate("owner", "name email");

  return res.status(201).json({
    status: "success",
    code: "WORKSPACE_FETCHED",
    myWorkspace,
    message: "Worskspaces fetched successfully",
  });
};

export const sendInvite = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { workspaceId, role = "member" } = req.body ?? {};
  const { emails } = req?.body;
  let normalizedEmails: string[] = [];
  if (Array.isArray(emails)) {
    // Process each email
    normalizedEmails = emails.map((email) => normalizeEmail(email));
  }

  console.log("Normalized Emails:", normalizedEmails);

  // Validate inputs
  if (normalizedEmails.length === 0 || !workspaceId) {
    return res.status(404).json({
      status: "error",
      code: "MISSING_FIELDS",
      message: "Emails and workspace ID are required",
    });
  }

  //user must have privileges to send invite
  const workspace = await Workspace.findOne({
    _id: workspaceId,
    "members.user": userId,
  });

  console.log("Workspace found for invite:", workspace);

  // Check if the user is a member of the workspace
  if (!workspace) {
    return res.status(403).json({
      status: "error",
      code: "FORBIDDEN",
      message: "You do not have permission to send invites for this workspace",
    });
  }

  const isExistingMember = async (email: string) => {
    const memberUsers = await Promise.all(
      workspace.members.map((m) => User.findById(m.user).select("email")),
    );
    return memberUsers.some((u) => u?.email === email);
  };

  const isPendingInvite = async (email: string, workspaceId: string) => {
    const existingInvite = await Invitation.findOne({
      workspace: workspaceId,
      email,
      status: "pending",
    });
    if (existingInvite) {
      console.log("Pending invite found for email:", email);
    }
    return !!existingInvite;
  };

  for (const normalizedEmail of normalizedEmails) {
    const existingMember = await isExistingMember(normalizedEmail);
    console.log("Existing members check:", existingMember);

    // Check if the user is already a member of the workspace
    if (existingMember) {
      return res.status(400).json({
        status: "error",
        code: "ALREADY_MEMBER",
        message: "This user is already a member of the workspace",
      });
    }

    // Check if an invitation has already been sent to this email for the same workspace
    if (await isPendingInvite(normalizedEmail, workspaceId)) {
      return res.status(400).json({
        status: "error",
        code: "INVITE_ALREADY_SENT",
        message: "An invitation has already been sent to this email",
      });
    }

    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const inviteCode = generateInviteCode(8);
    let invite;
    try {
      invite = await Invitation.findOneAndUpdate(
        {
          workspace: workspaceId,
          email: normalizedEmail,
          status: "pending",
        },
        {
          $set: {
            workspace: workspaceId,
            inviteCode,
            invitedBy: userId,
            role,
            email: normalizedEmail,
            expiresAt,
          },
        },
        {
          upsert: true,
          new: true,
          runValidators: true,
          setDefaultsOnInsert: true,
        },
      );
    } catch (error) {
      console.error("Error creating invitation:", error);
      return res.status(500).json({
        status: "error",
        code: "INVITATION_CREATION_FAILED",
        message: "Failed to create invitation. Please try again.",
      });
    }

    const inviteLink = `${process.env.BACKEND_URL}/api/workspace/join?token=${invite.inviteCode}`;
    const emailSubject = `You're invited to join the workspace "${workspace.name}"`;
    const emailBody = `
      <p>Hello,</p>
      <p>You have been invited to join the workspace "<strong>${workspace.name}</strong>".</p>
      <p>Click the link below to accept the invitation:</p>
      <a href="${inviteLink}">${inviteLink}</a>
      <p>or use this code: <strong>${invite.inviteCode}</strong></p>
      <p>This invitation will expire in 24 hours.</p>
      <p>If you did not expect this invitation, please ignore this email.</p>
    `;
    try {
      await sendEmail(normalizedEmail, emailSubject, emailBody);
    } catch (error) {
      console.error("Error sending invitation email:", error);
      return res.status(500).json({
        status: "error",
        code: "EMAIL_SEND_FAILED",
        message: "Failed to send invitation email. Please try again.",
      });
    }
  }
  return res.status(200).json({
    status: "success",
    code: "INVITATION_SENT",
    message: `Invitation sent to ${normalizedEmails.join(", ")}`,
  });
};

export const joinWorkspace = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  const { token } = req.query as { token?: string };
  if (!token) {
    return res.status(400).json({
      status: "error",
      code: "MISSING_TOKEN",
      message: "Invite token is required",
    });
  }

  const invite = await Invitation.findOne({
    inviteCode: token,
    status: "pending",
  });
  if (!invite) {
    return res.status(404).json({
      status: "error",
      code: "INVALID_TOKEN",
      message: "Invalid or expired invite token",
    });
  }

  const workspaceToJoin = await Workspace.findById(invite.workspace);
  if (!workspaceToJoin) {
    return res.status(404).json({
      status: "error",
      code: "WORKSPACE_NOT_FOUND",
      message: "Workspace not found",
    });
  }

  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({
      status: "error",
      code: "AUTH_FAILED",
      isAuthenticated: false,
      message: "Unauthorized",
    });
  }

  await Workspace.updateOne(
    {
      _id: workspaceToJoin._id,
    },
    {
      $addToSet: { members: { user: userId, role: invite.role } },
    },
  );
  return res.status(200).json({
    status: "success",
    code: "JOINED_WORKSPACE",
    message: `Successfully joined the workspace "${workspaceToJoin.name}"`,
  });
};
