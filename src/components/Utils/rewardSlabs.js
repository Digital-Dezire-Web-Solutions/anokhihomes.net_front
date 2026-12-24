// Each target starts where the previous one ended.
export const buildRewardSlabs = (rewards = [], matched = 0) => {
  let start = 0;
  return [...rewards]
    .sort((a, b) => a.level - b.level)
    .map((r) => {
      const required = Number(r.targetBusiness) || 0;
      const unlockAt = start + required;
      const current = Math.min(Math.max(matched - start, 0), required);
      const slab = {
        _id: r._id,
        level: r.level,
        slabStart: start,
        unlockAt,
        required,
        current,
        percent: required ? (current / required) * 100 : 0,
        completed: matched >= unlockAt,
      };
      start = unlockAt;
      return slab;
    });
};