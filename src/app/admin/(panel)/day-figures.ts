/** Figures counted by hand on the day and entered on the dashboard. Saved as headline figures (Results). */
export const DAY_FIGURES = ["Breast cancer examinations", "Eye checks", "Glasses given", "Clothes donated", "Food items donated"] as const;
export type DayFigure = (typeof DAY_FIGURES)[number];
