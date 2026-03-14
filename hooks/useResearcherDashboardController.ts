import {
  executeMongoSqlWithToken,
  exportMongoCollectionWithToken,
  fetchResearcherDashboardWithToken,
  uploadJsonToMongoCollectionWithToken,
} from "../services/statisticsService";

type Params = {
  setResearchDashboardPayload: React.Dispatch<React.SetStateAction<any>>;
  getAuthToken: () => Promise<string | null>;
};

export const useResearcherDashboardController = ({
  setResearchDashboardPayload,
  getAuthToken,
}: Params) => {
  const refreshDashboardData = async () => {
    const token = await getAuthToken();
    if (!token) throw new Error("Authentication token missing");
    const payload = await fetchResearcherDashboardWithToken(token, {
      refresh: true,
    });
    setResearchDashboardPayload(payload);
    return payload;
  };

  const executeSqlQuery = async (sql: string) => {
    const token = await getAuthToken();
    if (!token) throw new Error("Authentication token missing");
    return executeMongoSqlWithToken(token, sql);
  };

  const uploadJsonToCollection = async (
    collectionName: string,
    payload: Record<string, unknown> | Record<string, unknown>[],
  ) => {
    const token = await getAuthToken();
    if (!token) throw new Error("Authentication token missing");
    return uploadJsonToMongoCollectionWithToken(token, collectionName, payload);
  };

  const exportCollection = async (collectionName: string) => {
    const token = await getAuthToken();
    if (!token) throw new Error("Authentication token missing");
    return exportMongoCollectionWithToken(token, collectionName);
  };

  return {
    executeSqlQuery,
    exportCollection,
    refreshDashboardData,
    uploadJsonToCollection,
  };
};

export default useResearcherDashboardController;
