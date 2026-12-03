import mongoose from "mongoose";

const invitationSchema = new mongoose.Schema(
  {
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      index: true,
      required: true,
    },
    inviteCode: {
      type: String,
      required: true,
      unique: true,
    },
    invitedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    role: {
      type: String,
      enum: ["owner", "admin", "member", "viewer"],
      default: "member",
    },
    status: {
      type: String,
      enum: ["pending", "accepted", "declined"],
      default: "pending",
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000), // Invite code expires in 24 hours
      required: true,
    },
  },
  { timestamps: true },
);

// Create an index on the expiresAt field to automatically delete expired invitations
invitationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Create an index on the workspace & email fields to ensure uniqueness of invitations per workspace and email
invitationSchema.index(
  { workspace: 1, email: 1 },
  { unique: true, partialFilterExpression: { status: "pending" } },
);

const Invitation = mongoose.model("Invitation", invitationSchema);
export default Invitation;
