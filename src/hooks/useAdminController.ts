import { AppScreen, User } from "../../packages/types";
import {
  createParticipantWithToken,
  deleteParticipantWithToken,
  fetchParticipantsWithToken,
  updateParticipantWithToken,
} from "../services/participantService";
import {
  createSystemUserWithToken,
  deleteSystemUserWithToken,
  fetchSystemUsersWithToken,
  updateSystemUserWithToken,
} from "../services/systemUserService";

type Params = {
  currentUser: User | null;
  setCurrentUser: React.Dispatch<React.SetStateAction<User | null>>;
  setServerParticipants: React.Dispatch<React.SetStateAction<User[]>>;
  setServerSystemUsers: React.Dispatch<React.SetStateAction<User[]>>;
  setScreen: React.Dispatch<React.SetStateAction<AppScreen>>;
  clearAuthSession: () => Promise<void>;
  getAuthToken: () => Promise<string | null>;
};

export const useAdminController = ({
  currentUser,
  setCurrentUser,
  setServerParticipants,
  setServerSystemUsers,
  setScreen,
  clearAuthSession,
  getAuthToken,
}: Params) => {
  const handleSystemUserUpdate = async (
    pathUserId: string,
    body: Record<string, unknown>,
  ) => {
    if (currentUser && currentUser.type === "researcher" && String(currentUser.id) === pathUserId) {
      throw new Error("cannot edit the currently signed-in researcher");
    }

    const token = await getAuthToken();
    if (!token) throw new Error("missing auth token");

    const updatedUser = await updateSystemUserWithToken(token, pathUserId, body);
    setServerSystemUsers((prev) =>
      prev.map((systemUser) =>
        String(systemUser.id) === pathUserId ? updatedUser : systemUser,
      ),
    );

    if (currentUser && String(currentUser.id) === pathUserId) {
      setCurrentUser(updatedUser);
    }

    return updatedUser;
  };

  const handleSystemUserCreate = async (body: Record<string, unknown>) => {
    const token = await getAuthToken();
    if (!token) throw new Error("missing auth token");

    const createdUser = await createSystemUserWithToken(token, body);
    try {
      const refreshedUsers = await fetchSystemUsersWithToken(token);
      setServerSystemUsers(refreshedUsers);
    } catch {
      setServerSystemUsers((prev) => [...prev, createdUser]);
    }
    return createdUser;
  };

  const handleSystemUserDelete = async (pathUserId: string) => {
    if (currentUser && currentUser.type === "researcher" && String(currentUser.id) === pathUserId) {
      throw new Error("cannot delete the currently signed-in researcher");
    }

    const token = await getAuthToken();
    if (!token) throw new Error("missing auth token");

    await deleteSystemUserWithToken(token, pathUserId);
    setServerSystemUsers((prev) =>
      prev.filter((systemUser) => String(systemUser.id) !== pathUserId),
    );
  };

  const handleParticipantCreate = async (body: Record<string, unknown>) => {
    const token = await getAuthToken();
    if (!token) throw new Error("missing auth token");

    const createdParticipant = await createParticipantWithToken(token, body);
    setServerParticipants((prev) => [...prev, createdParticipant]);
    return createdParticipant;
  };

  const handleParticipantUpdate = async (
    pathParticipantId: string,
    body: Record<string, unknown>,
  ) => {
    const token = await getAuthToken();
    if (!token) throw new Error("missing auth token");

    const updatedParticipant = await updateParticipantWithToken(
      token,
      pathParticipantId,
      body,
    );

    setServerParticipants((prev) =>
      prev.map((participant) =>
        String(participant.participantId ?? participant.id) === pathParticipantId
          ? updatedParticipant
          : participant,
      ),
    );

    if (
      currentUser &&
      String(currentUser.participantId ?? currentUser.id) === pathParticipantId
    ) {
      setCurrentUser(updatedParticipant);
    }

    return updatedParticipant;
  };

  const handleParticipantDelete = async (pathParticipantId: string) => {
    const token = await getAuthToken();
    if (!token) throw new Error("missing auth token");

    await deleteParticipantWithToken(token, pathParticipantId);
    setServerParticipants((prev) =>
      prev.filter(
        (participant) =>
          String(participant.participantId ?? participant.id) !==
          pathParticipantId,
      ),
    );

    if (
      currentUser &&
      String(currentUser.participantId ?? currentUser.id) === pathParticipantId
    ) {
      setCurrentUser(null);
      setScreen(AppScreen.Login);
      await clearAuthSession();
    }
  };

  const openManageParticipantsForResearcher = async () => {
    try {
      const token = await getAuthToken();
      if (token) {
        const fetchedParticipants = await fetchParticipantsWithToken(token);
        setServerParticipants(fetchedParticipants);
      }
    } catch (error) {
      console.warn("Failed to fetch participants for researcher", error);
    } finally {
      setScreen(AppScreen.ManageParticipants);
    }
  };

  const openManageSystemUsersForResearcher = async () => {
    try {
      const token = await getAuthToken();
      if (token) {
        const fetchedUsers = await fetchSystemUsersWithToken(token);
        setServerSystemUsers(fetchedUsers);
      }
    } catch (error) {
      console.warn("Failed to fetch system users for researcher", error);
    } finally {
      setScreen(AppScreen.ManageSystemUsers);
    }
  };

  return {
    handleSystemUserUpdate,
    handleSystemUserCreate,
    handleSystemUserDelete,
    handleParticipantCreate,
    handleParticipantUpdate,
    handleParticipantDelete,
    openManageParticipantsForResearcher,
    openManageSystemUsersForResearcher,
  };
};

export default useAdminController;
