import { get, update } from "idb-keyval";

const KEY = "animeLifeProjects";

export const listProjects = async () => (await get(KEY)) || [];

export const putProject = (project) =>
  update(KEY, (all = []) => [
    ...all.filter((p) => p.id !== project.id),
    project,
  ]);