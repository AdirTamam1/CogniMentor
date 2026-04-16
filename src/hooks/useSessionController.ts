import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect } from "react";
import { API_BASE_URL } from "../router/appShared";
import { AVATARS } from "../../packages/constants";
import {
  AppScreen,
  LoginRequest,
  PasswordResetIdentity,
  User,
} from "../../packages/types";
import { fetchExerciseBySessionStep } from "../services/participantService";
import { verifyTokenAndLoadUser } from "../services/authService";
import {
  fetchAvatars,
  fetchParticipantsWithToken,
} from "../services/participantService";
import { fetchExerciseSessionStepPairs } from "../services/exerciseService";
import { fetchSystemUsersWithToken } from "../services/systemUserService";
import { Exercise as ExerciseType } from "../../packages/types";

export const AUTH_TOKEN_KEY = "auth:token";
export const AUTH_USER_KEY = "auth:user";
export const PASSWORD_EXPIRED_CODE = "PASSWORD_EXPIRED";
export const PASSWORD_EXPIRED_MESSAGE = "תוקף הסיסמה פג! יצירת סיסמה חדשה";

type Params = {
  authToken: string | null;
  setAuthToken: React.Dispatch<React.SetStateAction<string | null>>;
  setLoginError: React.Dispatch<React.SetStateAction<string>>;
  setLoginErrorCode: React.Dispatch<React.SetStateAction<string | null>>;
  setPasswordResetIdentity: React.Dispatch<
    React.SetStateAction<PasswordResetIdentity | null>
  >;
  setStatsVisible: React.Dispatch<React.SetStateAction<boolean>>;
  setCurrentUser: React.Dispatch<React.SetStateAction<User | null>>;
  setServerParticipants: React.Dispatch<React.SetStateAction<User[]>>;
  setServerSystemUsers: React.Dispatch<React.SetStateAction<User[]>>;
  setServerAvatars: React.Dispatch<
    React.SetStateAction<Array<{ id: string; src: string }>>
  >;
  setExtraExercises: React.Dispatch<React.SetStateAction<ExerciseType[]>>;
  setScreen: React.Dispatch<React.SetStateAction<AppScreen>>;
  setAuthBootstrapping: React.Dispatch<React.SetStateAction<boolean>>;
};

const navigateByUserType = (
  user: User,
  setScreen: React.Dispatch<React.SetStateAction<AppScreen>>,
) => {
  setScreen(
    user.type === "researcher"
      ? AppScreen.ResearcherDashboard
      : AppScreen.ParticipantEntry,
  );
};

export const useSessionController = ({
  authToken,
  setAuthToken,
  setLoginError,
  setLoginErrorCode,
  setPasswordResetIdentity,
  setStatsVisible,
  setCurrentUser,
  setServerParticipants,
  setServerSystemUsers,
  setServerAvatars,
  setExtraExercises,
  setScreen,
  setAuthBootstrapping,
}: Params) => {
  const clearAuthSession = async () => {
    setAuthToken(null);
    try {
      await AsyncStorage.multiRemove([AUTH_TOKEN_KEY, AUTH_USER_KEY]);
    } catch (error) {
      console.warn("Failed to clear auth session", error);
    }
  };

  const getAuthToken = async () => {
    if (authToken) {
      return authToken;
    }

    const tokenFromStorage = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    if (tokenFromStorage) {
      setAuthToken(tokenFromStorage);
    }
    return tokenFromStorage;
  };

  const handleLogin = async (request: LoginRequest) => {
    try {
      setLoginError("");
      setLoginErrorCode(null);
      setPasswordResetIdentity(null);
      const userId = String(request.userId ?? "").trim();
      const password = String(request.password ?? "").trim();

      if (!userId || !password) {
        setLoginError("יש להזין מזהה משתמש וסיסמה");
        return;
      }

      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: userId,
          password,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        const responseCode =
          typeof payload?.code === "string" ? payload.code : null;
        setLoginErrorCode(responseCode);

        if (responseCode === PASSWORD_EXPIRED_CODE) {
          const identityFromPayload = {
            id: String(payload?.user?.id ?? userId),
            firstName: String(payload?.user?.firstName ?? ""),
            lastName: String(payload?.user?.lastName ?? ""),
          };
          setPasswordResetIdentity(identityFromPayload);
          setLoginError(PASSWORD_EXPIRED_MESSAGE);
          return;
        }

        setLoginError(payload?.error || "Login failed");
        return;
      }

      const token = payload?.token;
      if (!token) {
        setLoginError("Login failed: missing token");
        return;
      }

      const verifiedUser = await verifyTokenAndLoadUser(token);
      const shouldLoadParticipants = verifiedUser.type === "teacher" || verifiedUser.type === "researcher";
      const shouldLoadSystemUsers = verifiedUser.type === "researcher";

      const [fetchedParticipants, fetchedAvatars, fetchedExercises, fetchedSystemUsers] = await Promise.all([
        shouldLoadParticipants ? fetchParticipantsWithToken(token) : Promise.resolve([]),
        fetchAvatars(AVATARS),
        (async () => {
          const pairs = await fetchExerciseSessionStepPairs();
          const exercises = await Promise.all(
            pairs.map(async (pair: { session: number; step: number }) => {
              try {
                return await fetchExerciseBySessionStep(pair.session, pair.step);
              } catch {
                return null;
              }
            }),
          );
          return exercises.filter((exercise): exercise is ExerciseType => Boolean(exercise));
        })(),
        shouldLoadSystemUsers ? fetchSystemUsersWithToken(token) : Promise.resolve([]),
      ]);

      setServerParticipants(fetchedParticipants);
      setServerAvatars(fetchedAvatars);
      setExtraExercises(fetchedExercises);
      setServerSystemUsers(fetchedSystemUsers);

      await AsyncStorage.multiSet([
        [AUTH_TOKEN_KEY, token],
        [AUTH_USER_KEY, JSON.stringify(verifiedUser)],
      ]);

      setAuthToken(token);
      setStatsVisible(false);
      setPasswordResetIdentity(null);
      setCurrentUser(verifiedUser);
      navigateByUserType(verifiedUser, setScreen);
    } catch (error) {
      console.warn("Login request failed", error);
      setLoginErrorCode(null);
      setPasswordResetIdentity(null);
      setLoginError("התחברות נכשלה, בדוק חיבור לשרת");
    }
  };

  useEffect(() => {
    const restoreSession = async () => {
      try {
        const token = await getAuthToken();
        if (!token) {
          setAuthBootstrapping(false);
          return;
        }

        const verifiedUser = await verifyTokenAndLoadUser(token);
        const shouldLoadParticipants = verifiedUser.type === "teacher" || verifiedUser.type === "researcher";
        const shouldLoadSystemUsers = verifiedUser.type === "researcher";

        const [fetchedParticipants, fetchedAvatars, fetchedExercises, fetchedSystemUsers] = await Promise.all([
          shouldLoadParticipants ? fetchParticipantsWithToken(token) : Promise.resolve([]),
          fetchAvatars(AVATARS),
          (async () => {
            const pairs = await fetchExerciseSessionStepPairs();
            const exercises = await Promise.all(
              pairs.map(async (pair: { session: number; step: number }) => {
                try {
                  return await fetchExerciseBySessionStep(pair.session, pair.step);
                } catch {
                  return null;
                }
              }),
            );
            return exercises.filter((exercise): exercise is ExerciseType => Boolean(exercise));
          })(),
          shouldLoadSystemUsers ? fetchSystemUsersWithToken(token) : Promise.resolve([]),
        ]);

        setServerParticipants(fetchedParticipants);
        setServerAvatars(fetchedAvatars);
        setExtraExercises(fetchedExercises);
        setServerSystemUsers(fetchedSystemUsers);

        setCurrentUser(verifiedUser);
        navigateByUserType(verifiedUser, setScreen);
      } catch (error) {
        console.warn("Session restore failed", error);
        await clearAuthSession();
        setCurrentUser(null);
        setScreen(AppScreen.Login);
      } finally {
        setAuthBootstrapping(false);
      }
    };

    void restoreSession();
  }, []);

  return {
    clearAuthSession,
    getAuthToken,
    handleLogin,
  };
};

export default useSessionController;
