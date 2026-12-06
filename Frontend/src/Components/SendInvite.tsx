import { MultiSelect } from "primereact/multiselect";
import { useEffect, useMemo, useState } from "react";
import type { User } from "../interface";
import { useAppSelector } from "../redux/store/hooks";
import type { RootState } from "../redux/store/store";
import { selectActiveWorkspace } from "../redux/selector";
import { useModalContext } from "../Context/ModalContext";
import Button from "./shared/Button";

const SendInvite = () => {
  const { setIsSendInviteModalOpen } = useModalContext();
  const activeWorkspace = useAppSelector(selectActiveWorkspace);
  const allUsers = useAppSelector((s: RootState) => s.user.allUsers);
  const currentUser = useAppSelector((s: RootState) => s.user.currentUser);

  useEffect(() => {
    console.log(activeWorkspace);
    console.log(allUsers);
    console.log("Current user>>>", currentUser);
  }, []);

  const memberOptions = useMemo(
    () =>
      (allUsers ?? [])
        .filter((user: User) => user._id !== currentUser?._id)
        .map((user: User) => ({
          label: user.name,
          value: user._id,
        })),
    [currentUser, allUsers],
  );

  const roles = [
    { value: "admin", label: "Admin" },
    { value: "member", label: "Member" },
  ];

  const [selectedMembers, setSelectedMembers] = useState<
    Array<{ label: string; value: string }>
  >([]);
  return (
    <div className="absolute inset-0 z-50 flex h-full w-full items-center justify-center bg-[linear-gradient(135deg,#020617CC_0%,#0f172aCC_55%,#1e293bCC_100%)]">
      <div className="add-modal w-full px-6 py-8 max-w-lg bg-[#111a2e] border border-slate-700/70 rounded-xl shadow-lg backdrop-blur-sm">
        <div className="modal-header flex flex-col">
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">
            Invite to {activeWorkspace?.name ?? "Workspace"}
          </h3>
        </div>
        <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
          <div className="flex flex-col gap-3">
            <label
              className="block text-xs font-medium tracking-wider text-slate-600 dark:text-slate-400 mb-1.5"
              htmlFor="workspaceName"
            >
              Invite Members
            </label>
            <input
              id="workspaceName"
              type="text"
              placeholder="Enter workspace name..."
              className="w-full text-sm text-slate-200 placeholder-slate-500 bg-slate-800/60 border border-slate-700/70 rounded-xl p-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all"
            />

            <MultiSelect
              value={selectedMembers}
              onChange={(e) => setSelectedMembers(e.value)}
              options={memberOptions}
              optionLabel="label"
              display="chip"
              placeholder="Select members"
              maxSelectedLabels={2}
              className="w-full h-10 items-center rounded-xl border border-slate-700/70 bg-slate-800/60 text-slate-200 transition-all
                  focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20
                  [&_.p-multiselect-label]:py-0 [&_.p-multiselect-label]:px-3 [&_.p-multiselect-label]:text-sm [&_.p-multiselect-token]:py-0.5 [&_.p-multiselect-token]:px-2 [&_.p-multiselect-token]:text-xs
                  [&_.p-multiselect-label.p-placeholder]:text-slate-500
                  [&_.p-multiselect-trigger]:w-10 [&_.p-multiselect-trigger]:text-slate-400"
            />
            <select className="text-sm text-slate-200 placeholder-slate-500 bg-slate-800/60 border border-slate-700/70 rounded-xl p-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all">
              {roles.map((role) => (
                <option value={role.value}>{role.label}</option>
              ))}
            </select>
          </div>

          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-5">
            Invites expire in 7 days.
          </p>

          <div className="flex justify-end gap-3 pt-2">
            <Button
              buttonStyle="secondary"
              type="button"
              onClick={() => setIsSendInviteModalOpen(false)}
            >
              Cancel
            </Button>
            <Button buttonStyle="primary" type="submit">
              Send Invite
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SendInvite;
