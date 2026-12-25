import { api } from "./axios";

export const dashboard = async (wallet) => {
  const res = await api.post("/node/dashboard", {
    wallet,
  });

  return res.data.data;
};

export const getWeeklyHistory = async (nodeId) => {
  const { data } = await api.get(`/history/weekly/${nodeId}`);
  return data;
};
