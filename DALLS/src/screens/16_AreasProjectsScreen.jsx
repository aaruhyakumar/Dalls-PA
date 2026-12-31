import React, { useState } from 'react';
import { useApp } from '../context/AppContext';

export default function AreasProjectsScreen() {
  const {
    navigate,
    goBack,
    theme,
    areas,
    projects,
    tasks,
    createArea,
    deleteArea,
    createProject,
    setSelectedProject,
    showToast,
  } = useApp();
  const isDark = theme === 'dark';

  const [newAreaName, setNewAreaName] = useState('');
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectAreaId, setNewProjectAreaId] = useState('');
  const [confirmDeleteAreaId, setConfirmDeleteAreaId] = useState(null);
  const [busyArea, setBusyArea] = useState(false);
  const [busyProject, setBusyProject] = useState(false);

  const areaStyles = [
    'bg-college text-on-college',
    'bg-startups text-on-startups',
    'bg-rotaract text-on-rotaract',
    'bg-coaching text-on-coaching',
    'bg-personal text-on-personal',
  ];

  const handleCreateArea = async (e) => {
    e.preventDefault();
    if (!newAreaName.trim()) {
      showToast('Please enter an area name');
      return;
    }
    if (busyArea) return;
    setBusyArea(true);
    try {
      await createArea({ name: newAreaName.trim() });
      setNewAreaName('');
      showToast('Area created');
    } catch (err) {
      showToast(err.message || 'Could not create area');
    } finally {
      setBusyArea(false);
    }
  };

  const handleDeleteArea = async (area) => {
    if (confirmDeleteAreaId !== area.id) {
      setConfirmDeleteAreaId(area.id);
      return;
    }
    try {
      await deleteArea(area.id);
      if (newProjectAreaId === area.id) setNewProjectAreaId('');
      setConfirmDeleteAreaId(null);
      showToast(`Deleted "${area.name}"`);
    } catch (err) {
      showToast(err.message || 'Cannot delete area');
    }
  };

  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!newProjectName.trim()) {
      showToast('Please enter a project name');
      return;
    }
    if (busyProject) return;
    setBusyProject(true);
    try {
      await createProject({
        name: newProjectName.trim(),
        areaId: newProjectAreaId || null,
      });
      setNewProjectName('');
      showToast('Project created');
    } catch (err) {
      showToast(err.message || 'Could not create project');
    } finally {
      setBusyProject(false);
    }
  };

  const surfaceCls = isDark ? 'bg-dark-surface text-dark-on-surface' : 'bg-light-surface text-light-on-surface';
  const cardCls = isDark
    ? 'bg-dark-surface-container-lowest border-dark-outline-variant text-dark-on-surface'
    : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface';
  const mutedCls = isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant';

  return (
    <div className="app-screen w-full">
      <div className={`min-h-screen max-w-md mx-auto flex flex-col relative pb-32 ${surfaceCls}`}>
        <header className="px-page-margin pt-6 pb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={goBack}
            aria-label="Go back"
            className={`w-11 h-11 rounded-full border flex items-center justify-center ${
              isDark ? 'bg-dark-surface-container-lowest border-dark-outline-variant text-dark-on-surface' : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface'
            }`}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">arrow_back</span>
          </button>
          <h1 className="font-headline text-headline-lg-mobile">Areas &amp; Projects</h1>
          <span className={`font-label text-label-sm uppercase ${mutedCls}`}>
            {areas.length} {areas.length === 1 ? 'AREA' : 'AREAS'}
          </span>
        </header>

        <main className="px-page-margin flex flex-col gap-5">
          <form onSubmit={handleCreateArea} className="flex gap-2">
            <label htmlFor="new-area-input" className="sr-only">New area name</label>
            <input
              id="new-area-input"
              type="text"
              value={newAreaName}
              onChange={(e) => setNewAreaName(e.target.value)}
              placeholder="New area name (e.g. Work, Health)..."
              className={`flex-1 min-h-11 px-4 rounded-full border font-body text-body-sm focus:outline-none ${cardCls}`}
            />
            <button
              type="submit"
              disabled={busyArea}
              className="min-h-11 px-4 rounded-full bg-yellow text-on-yellow font-label text-label-sm font-bold disabled:opacity-50"
            >
              {busyArea ? 'Adding...' : 'Add Area'}
            </button>
          </form>

          {areas.length === 0 ? (
            <div className={`rounded-xl border p-6 text-center ${cardCls}`}>
              <p className={`font-body text-body-sm ${mutedCls}`}>
                No areas yet. Create an area above to organize your tasks and projects.
              </p>
            </div>
          ) : (
            <section aria-label="Life areas" className="grid grid-cols-2 gap-2.5">
              {areas.map((area, idx) => {
                const activeCount = (tasks || []).filter(
                  (t) => t.status !== 'completed' && (t.areaId === area.id || t.areas?.id === area.id)
                ).length;
                const isConfirming = confirmDeleteAreaId === area.id;
                return (
                  <div
                    key={area.id}
                    className={`rounded-lg p-3.5 flex items-start justify-between gap-2 ${areaStyles[idx % areaStyles.length]}`}
                  >
                    <div className="flex flex-col gap-1 min-w-0">
                      <span className="font-title text-title-md truncate">{area.name}</span>
                      <span className="font-body text-body-sm tabular-nums">{activeCount} active</span>
                    </div>
                    {isConfirming ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteAreaId(null)}
                          className="min-h-11 px-2 text-xs font-bold underline"
                        >
                          No
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteArea(area)}
                          className="min-h-11 px-2.5 rounded-full bg-black text-white text-xs font-bold"
                        >
                          Del
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleDeleteArea(area)}
                        aria-label={`Delete ${area.name}`}
                        className="w-11 h-11 -mr-2 -mt-1 flex items-center justify-center opacity-70 hover:opacity-100 shrink-0"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">close</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </section>
          )}

          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-title-lg font-bold">Projects</h2>
              <span className={`font-label text-label-sm uppercase ${mutedCls}`}>
                {projects.length} {projects.length === 1 ? 'PROJECT' : 'PROJECTS'}
              </span>
            </div>

            <form onSubmit={handleCreateProject} className={`rounded-xl border p-4 flex flex-col gap-2.5 ${cardCls}`}>
              <label htmlFor="new-project-name" className="sr-only">New project name</label>
              <input
                id="new-project-name"
                type="text"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                placeholder="New project name..."
                className={`w-full min-h-11 bg-transparent border-b pb-2 font-body text-body-md focus:outline-none ${isDark ? 'border-dark-outline-variant' : 'border-light-outline-variant'}`}
              />
              <div className="flex items-center gap-2">
                <label htmlFor="new-project-area" className="sr-only">Project area</label>
                <select
                  id="new-project-area"
                  value={newProjectAreaId}
                  onChange={(e) => setNewProjectAreaId(e.target.value)}
                  className={`flex-1 min-h-11 px-3 rounded-lg border text-xs ${cardCls}`}
                >
                  <option value="">No area</option>
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={busyProject}
                  className="min-h-11 px-4 rounded-full bg-violet text-white font-label text-label-sm font-bold disabled:opacity-50"
                >
                  {busyProject ? 'Creating...' : 'Create Project'}
                </button>
              </div>
            </form>

            {projects.length === 0 ? (
              <div className={`rounded-xl border p-6 text-center ${cardCls}`}>
                <p className={`font-body text-body-sm ${mutedCls}`}>
                  No projects yet. Create one above to group related tasks and milestones.
                </p>
              </div>
            ) : (
              projects.map((proj) => {
                const projTasks = (tasks || []).filter((t) => t.projectId === proj.id);
                const doneTasks = projTasks.filter((t) => t.status === 'completed').length;
                return (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => {
                      setSelectedProject(proj);
                      navigate('project-detail');
                    }}
                    className={`w-full text-left rounded-xl border p-4 min-h-14 flex items-center justify-between gap-3 ${cardCls}`}
                  >
                    <div className="flex flex-col gap-1 min-w-0">
                      <span className="font-headline text-title-md font-bold truncate">{proj.name}</span>
                      <span className={`font-body text-body-sm ${mutedCls}`}>
                        {proj.areas?.name || 'General'} · {doneTasks}/{projTasks.length} tasks done
                      </span>
                    </div>
                    <span className="material-symbols-outlined opacity-60" aria-hidden="true">chevron_right</span>
                  </button>
                );
              })
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
