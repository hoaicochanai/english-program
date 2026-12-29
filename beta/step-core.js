// Step Tracker V6.1 — Core Logic
window.StepCore = {
  getStageProgress(stage) {
    const lessons = stage.lessons || [];
    if (!lessons.length) return { done: 0, total: 0, pct: 0 };
    const done = lessons.filter(l => l.done).length;
    return { done, total: lessons.length, pct: Math.round((done / lessons.length) * 100) };
  },
  isStageUnlocked(course, stageIndex) {
    if (stageIndex === 0) return true;
    const prev = course.stages[stageIndex - 1];
    return this.getStageProgress(prev).pct === 100;
  },
  getCourseProgress(course) {
    const stages = course.stages || [];
    let doneStages = 0;
    stages.forEach(s => { if (this.getStageProgress(s).pct === 100) doneStages++; });
    return { doneStages, totalStages: stages.length };
  }
};
