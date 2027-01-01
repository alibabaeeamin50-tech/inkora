import type { CommunityProfileRecord } from "../../storage/models/storage.types";
import type { ApiCounselorLink } from "../../../services/api/inkoraApi";

export interface OnlineCounselorSelection {
  link: ApiCounselorLink;
  counterpart: CommunityProfileRecord;
}

export function selectOnlineCounselorLink(
  links: ApiCounselorLink[],
  profile: CommunityProfileRecord | undefined,
  selectedLinkId?: string | null
): OnlineCounselorSelection | undefined {
  if (!profile) return undefined;

  const candidates = links.filter((link) =>
    link.status === "active" &&
    (profile.role === "advisor"
      ? link.advisor_user_id === profile.id
      : link.student_user_id === profile.id)
  );
  const link = candidates.find((candidate) => candidate.id === selectedLinkId) ?? candidates[0];
  if (!link) return undefined;

  const advisorIsViewer = profile.role === "advisor";
  const createdAt = Date.parse(link.created_at);
  return {
    link,
    counterpart: {
      id: advisorIsViewer ? link.student_user_id : link.advisor_user_id,
      name: advisorIsViewer ? link.student_name : link.advisor_name,
      code: "",
      canonicalCode: "",
      role: advisorIsViewer ? "student" : "advisor",
      createdAt: Number.isFinite(createdAt) ? createdAt : Date.now()
    }
  };
}
