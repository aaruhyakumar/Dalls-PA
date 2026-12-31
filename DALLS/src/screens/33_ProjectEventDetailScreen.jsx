import React, { useState } from 'react';
import { useApp } from '../context/AppContext';

export default function ProjectEventDetailScreen() {
  const {
    navigate,
    goBack,
    theme,
    selectedProject,
    projects,
    tasks,
    createTask,
    completeTask,
    updateTask,
    deleteProject,
    setSelectedProject,
    setSelectedTask,
    showToast,
  } = useApp();
  const isDark = theme === 'dark';
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState(null);
  const [addingTask, setAddingTask] = useState(false);
  const [deletingProj, setDeletingProj] = useState(false);

  const project = selectedProject
    ? (projects || []).find((p) => p.id === selectedProject.id) || selectedProject
    : null;
  const projectTasks = project ? (tasks || []).filter((t) => t.projectId === project.id) : [];
  const doneCount = projectTasks.filter((t) => t.status === 'completed').length;

  const handleAddProjectTask = async (e) => {
    e.preventDefault();
    if (!project || addingTask) return;
    if (!newTaskTitle.trim()) {
      showToast('Enter a task title');
      return;
    }
    setAddingTask(true);
    try {
      await createTask({
        title: newTaskTitle.trim(),
        projectId: project.id,
        areaId: project.areaId || null,
        priority: 'medium',
        status: 'scheduled',
      });
      setNewTaskTitle('');
      showToast('Task added to project');
    } catch (err) {
      showToast(err.message || 'Could not add task');
    } finally {
      setAddingTask(false);
    }
  };

  const handleToggleTask = async (item) => {
    if (busyTaskId) return;
    setBusyTaskId(item.id);
    try {
      if (item.status === 'completed') {
        await updateTask(item.id, { status: 'scheduled' });
      } else {
        await completeTask(item.id);
      }
    } catch (err) {
      showToast(err.message || 'Could not update task');
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleDeleteProject = async () => {
    if (!project || deletingProj) return;
    setDeletingProj(true);
    try {
      await deleteProject(project.id);
      setSelectedProject(null);
      showToast('Project deleted');
      navigate('areas');
    } catch (err) {
      showToast(err.message || 'Could not delete project');
    } finally {
      setDeletingProj(false);
      setConfirmDelete(false);
    }
  };

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 ${
      isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
    }`}>
      <header className="flex items-center justify-between pb-4 gap-2">
        <button
          type="button"
          onClick={goBack}
          aria-label="Go back"
          className={`w-11 h-11 rounded-full border flex items-center justify-center ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_back</span>
        </button>
        <span className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
          PROJECT DETAIL
        </span>
        {project ? (
          confirmDelete ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="min-h-[44px] px-2 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingProj}
                onClick={handleDeleteProject}
                className="min-h-[44px] px-3 rounded-full bg-[#F2784B] text-[#14130F] text-xs font-bold disabled:opacity-50"
              >
                Confirm
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="min-h-[44px] px-3 text-xs text-[#C7471C] dark:text-[#F2784B] font-bold"
            >
              Delete
            </button>
          )
        ) : (
          <div className="w-11" />
        )}
      </header>

      {!project ? (
        <main className={`rounded-3xl p-8 border text-center flex flex-col items-center gap-3 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <h1 className="font-headline font-bold text-lg">No project selected</h1>
          <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
            Create or pick a project in Areas &amp; Projects.
          </p>
          <button
            type="button"
            onClick={() => navigate('areas')}
            className="min-h-[44px] px-5 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold"
          >
            Go to Areas &amp; Projects
          </button>
        </main>
      ) : (
        <main className="flex flex-col gap-4">
          <div className="rounded-3xl bg-[#5B45E8] text-white p-6 flex flex-col gap-2 shadow-lg">
            <div className="flex items-center justify-between">
              <span className="font-label text-xs uppercase font-extrabold text-[#FFD34D]">
                {project.status || 'ACTIVE'}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-white font-label text-xs font-bold">
                {project.areas?.name || 'General'}
              </span>
            </div>
            <h1 className="font-headline font-extrabold text-2xl">{project.name}</h1>
            {project.description && (
              <p className="text-xs text-[#C9BEFF]">{project.description}</p>
            )}
          </div>

          <section className={`p-5 rounded-3xl border flex flex-col gap-3 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <div className="flex items-center justify-between">
              <span className="font-label text-xs uppercase font-extrabold text-[#5B45E8]">PROJECT TASKS</span>
              <span className="text-xs opacity-60 tabular-nums">{doneCount} of {projectTasks.length} done</span>
            </div>

            <form onSubmit={handleAddProjectTask} className="flex gap-2">
              <label htmlFor="project-task-input" className="sr-only">New project task</label>
              <input
                id="project-task-input"
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Add a milestone or task..."
                className={`flex-1 min-h-[44px] px-3 rounded-xl border text-xs ${
                  isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                }`}
              />
              <button
                type="submit"
                disabled={addingTask}
                className="min-h-[44px] px-4 rounded-xl bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold disabled:opacity-50"
              >
                {addingTask ? '...' : 'Add'}
              </button>
            </form>

            {projectTasks.length === 0 ? (
              <p className="text-xs opacity-60 text-center py-4">No tasks linked to this project yet.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {projectTasks.map((item) => {
                  const isDone = item.status === 'completed';
                  return (
                    <div
                      key={item.id}
                      className="p-2 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        disabled={busyTaskId === item.id}
                        onClick={() => handleToggleTask(item)}
                        aria-label={isDone ? `Mark ${item.title} active` : `Mark ${item.title} done`}
                        className="flex-1 min-h-[44px] px-2 flex items-center gap-3 text-left disabled:opacity-50"
                      >
                        <span className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                          isDone ? 'bg-[#5B45E8] border-[#5B45E8] text-white' : 'border-gray-400'
                        }`}>
                          {isDone && <span className="material-symbols-outlined text-[14px]" aria-hidden="true">check</span>}
                        </span>
                        <span className={`text-xs font-semibold ${isDone ? 'line-through opacity-50' : ''}`}>
                          {item.title}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTask(item);
                          navigate('task-detail');
                        }}
                        aria-label={`Open ${item.title}`}
                        className="w-11 h-11 rounded-full flex items-center justify-center opacity-70"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_right</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      )}
    </div>
  );
}
