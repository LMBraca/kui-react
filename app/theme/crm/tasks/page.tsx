'use client';
import { useState } from 'react';
import { TaskList, countTasksByState } from '@/modules/domains/crm/activity/TaskList';
import { DueCalendar } from '@/modules/domains/crm/activity/DueCalendar';
import { StatCard } from '@/modules/ui/StatCard';
import type { CrmTask } from '@/modules/domains/crm/types';
import { DEMO_NOW, DEMO_TZ, OWNERS, TASKS } from '../crm.data';

export default function CrmTasksPage() {
  const [tasks, setTasks] = useState<CrmTask[]>(TASKS);
  const counts = countTasksByState(tasks, DEMO_NOW, DEMO_TZ);

  return (
    <>
      <h2 className="text-lg font-semibold text-text-primary">My day</h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Tasks by state">
        <li><StatCard label="Overdue" value={counts.overdue} /></li>
        <li><StatCard label="Today" value={counts.today} /></li>
        <li><StatCard label="Upcoming" value={counts.upcoming} /></li>
        <li><StatCard label="Done" value={counts.done} /></li>
      </ul>
      <TaskList
        tasks={tasks}
        now={DEMO_NOW}
        timeZone={DEMO_TZ}
        locale="en-US"
        onToggleDone={(task, done) =>
          setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, doneAt: done ? DEMO_NOW : undefined } : t)))
        }
        onDelete={(task) => setTasks((all) => all.filter((t) => t.id !== task.id))}
      />
      <DueCalendar
        tasks={tasks}
        now={DEMO_NOW}
        timeZone={DEMO_TZ}
        locale="en"
        people={OWNERS}
        defaultDate={new Date(DEMO_NOW)}
        onReschedule={(task, dueAt) =>
          setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, dueAt: dueAt.toISOString() } : t)))
        }
      />
    </>
  );
}
