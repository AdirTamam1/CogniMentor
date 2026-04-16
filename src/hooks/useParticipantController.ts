import { AVATARS } from "../../packages/constants";
import { getErrorStatus, isMediatedGroupParticipant } from "../router/appShared";
import { clearLastSubgroupWithToken, updateLastSubgroupWithToken } from "../services/authService";
import {
  createMediationEntryWithToken,
  fetchMyMediationStatusWithToken,
  startAllMediationsWithToken,
  stopAllMediationsWithToken,
  stopMediationWithToken,
  unlinkMediationEntryWithToken,
} from "../services/mediationService";
import {
  activateParticipantWithToken,
  deactivateParticipantWithToken,
  fetchAvatars,
  fetchParticipantsWithToken,
  updateParticipantAvatar,
} from "../services/participantService";
import { AppScreen, Group, User } from "../../packages/types";

type Params = {
  currentUser: User | null;
  serverParticipants: User[];
  setCurrentUser: React.Dispatch<React.SetStateAction<User | null>>;
  setServerParticipants: React.Dispatch<React.SetStateAction<User[]>>;
  setServerAvatars: React.Dispatch<
    React.SetStateAction<Array<{ id: string; src: string }>>
  >;
  setAvatarDraftId: React.Dispatch<React.SetStateAction<string | null>>;
  setAvatarSaving: React.Dispatch<React.SetStateAction<boolean>>;
  setScreen: React.Dispatch<React.SetStateAction<AppScreen>>;
  setStatsVisible: React.Dispatch<React.SetStateAction<boolean>>;
  getAuthToken: () => Promise<string | null>;
};

export const useParticipantController = ({
  currentUser,
  serverParticipants,
  setCurrentUser,
  setServerParticipants,
  setServerAvatars,
  setAvatarDraftId,
  setAvatarSaving,
  setScreen,
  setStatsVisible,
  getAuthToken,
}: Params) => {
  const refreshParticipantsForVerification = async () => {
    try {
      const token = await getAuthToken();
      if (!token) return serverParticipants;

      const [fetchedParticipants, fetchedAvatars] = await Promise.all([
        fetchParticipantsWithToken(token),
        fetchAvatars(AVATARS),
      ]);
      setServerParticipants(fetchedParticipants);
      setServerAvatars(fetchedAvatars);
      return fetchedParticipants;
    } catch (error) {
      console.warn("Participant refresh for verification failed", error);
      return serverParticipants;
    }
  };

  const leaveParticipantEntryIfNeeded = async (participant: User | null) => {
    const participantId = String(participant?.participantId ?? "").trim();
    if (!participantId) return;

    const isMediatedGroup = participant?.group === Group.Mediated;

    try {
      const token = await getAuthToken();
      if (!token) return;

      if (isMediatedGroup) {
        try {
          await stopMediationWithToken(token, participantId);
        } catch (error) {
          if (getErrorStatus(error) !== 404) {
            console.warn("Failed to stop active mediation", error);
          }
        }

        try {
          await unlinkMediationEntryWithToken(token, participantId);
        } catch (error) {
          if (getErrorStatus(error) !== 404) {
            console.warn("Failed to unlink mediation entry", error);
          }
        }
      }

      await deactivateParticipantWithToken(token, participantId);
      setServerParticipants((prev) =>
        prev.map((item) =>
          String(item.participantId ?? item.id) === participantId
            ? { ...item, status: "Inactive" }
            : item,
        ),
      );

      setCurrentUser((prev) => {
        if (!prev || prev.type) return prev;
        if (String(prev.participantId ?? prev.id) !== participantId) return prev;
        return { ...prev, status: "Inactive" };
      });
    } catch (error) {
      console.warn("Failed to disconnect participant session", error);
    }
  };

  const handleParticipantEnter = async (participant: User) => {
    const previousParticipant = currentUser && !currentUser.type ? currentUser : null;

    if (
      previousParticipant &&
      String(previousParticipant.participantId ?? "") !==
        String(participant.participantId ?? "")
    ) {
      await leaveParticipantEntryIfNeeded(previousParticipant);
    }

    if (isMediatedGroupParticipant(participant)) {
      const token = await getAuthToken();
      const participantId = String(participant.participantId ?? "").trim();
      try {
        if (token && participantId) {
          await createMediationEntryWithToken(token, participantId);
        }
      } catch (error) {
        console.warn("Failed to create mediation entry", error);
      }
    }

    const participantId = String(participant.participantId ?? "").trim();
    if (participant.group === Group.Mediated && participantId) {
      try {
        const token = await getAuthToken();
        if (token) {
          const updatedOperator = await updateLastSubgroupWithToken(token, participantId);
          setCurrentUser((prev) => {
            if (!prev || prev.type !== updatedOperator.type) return prev;
            if (String(prev.id) !== String(updatedOperator.id)) return prev;
            return { ...prev, lastSubgroup: updatedOperator.lastSubgroup };
          });
        }
      } catch (error) {
        console.warn("Failed to update operator lastSubgroup", error);
      }
    }

    let activeParticipant = participant;
    try {
      const token = await getAuthToken();
      if (token && participantId) {
        activeParticipant = await activateParticipantWithToken(token, participantId);
      }
    } catch (error) {
      console.warn("Failed to activate participant on enter", error);
      activeParticipant = { ...participant, status: "Active" };
    }

    setServerParticipants((prev) =>
      prev.map((item) =>
        String(item.participantId ?? item.id) ===
        String(activeParticipant.participantId ?? activeParticipant.id)
          ? { ...item, status: "Active" }
          : item,
      ),
    );

    try {
      const fetchedAvatars = await fetchAvatars(AVATARS);
      setServerAvatars(fetchedAvatars);
    } catch (error) {
      console.warn("Failed to preload avatars on participant verification", error);
    }

    setCurrentUser(activeParticipant);
    setAvatarDraftId(null);
    setScreen(AppScreen.Dashboard);
    setStatsVisible(false);
  };

  const loadMediationStatusForParticipant = async () => {
    const token = await getAuthToken();
    if (!token) return false;
    const status = await fetchMyMediationStatusWithToken(token);
    return Boolean(status.isActive);
  };

  const toggleMediationForParticipant = async (shouldStart: boolean) => {
    const token = await getAuthToken();
    if (!token) throw new Error("missing auth token");

    if (shouldStart) {
      await startAllMediationsWithToken(token);
      return true;
    }

    await stopAllMediationsWithToken(token);
    return false;
  };

  const handleSaveAvatarSelection = async (avatarId: string) => {
    const participantId = String(currentUser?.participantId ?? "").trim();
    if (!participantId || !avatarId) {
      console.warn("Missing participantId or avatarId for avatar save");
      return;
    }

    try {
      setAvatarSaving(true);
      await updateParticipantAvatar(participantId, avatarId);
      setServerParticipants((prev) =>
        prev.map((participant) =>
          String(participant.participantId ?? "") === participantId
            ? { ...participant, avatarId }
            : participant,
        ),
      );
      setCurrentUser((prev) => (prev ? { ...prev, avatarId } : prev));
      setAvatarDraftId(null);
      setScreen(AppScreen.Dashboard);
    } catch (error) {
      console.warn("Failed to save avatar", error);
    } finally {
      setAvatarSaving(false);
    }
  };

  const clearTeacherLastSubgroup = async () => {
    try {
      const token = await getAuthToken();
      if (!token) throw new Error("missing auth token");
      const updatedOperator = await clearLastSubgroupWithToken(token);
      setCurrentUser((prev) => {
        if (!prev || prev.type !== updatedOperator.type) return prev;
        if (String(prev.id) !== String(updatedOperator.id)) return prev;
        return { ...prev, lastSubgroup: updatedOperator.lastSubgroup };
      });
    } catch (error) {
      console.warn("Failed to clear last subgroup", error);
    }
  };

  return {
    refreshParticipantsForVerification,
    leaveParticipantEntryIfNeeded,
    handleParticipantEnter,
    loadMediationStatusForParticipant,
    toggleMediationForParticipant,
    handleSaveAvatarSelection,
    clearTeacherLastSubgroup,
  };
};

export default useParticipantController;
