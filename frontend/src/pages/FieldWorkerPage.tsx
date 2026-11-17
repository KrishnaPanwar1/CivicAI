import React, { useEffect, useState } from 'react';
import {
  Navigation,
  Camera,
  CheckCircle,
  MapPin,
  ShieldCheck,
  Check,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuthStore } from '../stores/authStore';

export default function FieldWorkerPage() {
  const { user } = useAuthStore();
  const [tasks, setTasks] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Selected task to resolve
  const [activeTask, setActiveTask] = useState<any | null>(null);
  const [afterPhoto, setAfterPhoto] = useState<File | null>(null);
  const [afterPreview, setAfterPreview] = useState<string | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchTasks = async () => {
    setIsLoading(true);
    try {
      const { data } = await api.get('/complaints', {
        params: {
          page_size: 30,
          status: 'assigned',
        },
      });
      setTasks(data.items);
    } catch {
      toast.error('Could not load assigned tasks');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, []);

  const handleOpenNavigate = (lat: number, lon: number) => {
    const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`;
    window.open(url, '_blank');
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setAfterPhoto(file);
      setAfterPreview(URL.createObjectURL(file));
    }
  };

  const handleResolveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTask) return;

    setIsSubmitting(true);
    try {
      let afterMediaPath = undefined;

      // Upload after-photo if selected
      if (afterPhoto) {
        const formData = new FormData();
        formData.append('file', afterPhoto, afterPhoto.name);
        const { data: uploadRes } = await api.post('/files/upload', formData);
        afterMediaPath = uploadRes.file_path;
      }

      // Mark resolved
      await api.post('/officer/status', {
        complaint_id: activeTask.id,
        new_status: 'resolved',
        note: resolutionNote || 'Work verified and completed on site.',
        after_media_path: afterMediaPath,
      });

      toast.success(`Task ${activeTask.tracking_id} marked Resolved!`);
      setActiveTask(null);
      setAfterPhoto(null);
      setAfterPreview(null);
      setResolutionNote('');
      fetchTasks();
    } catch (err: unknown) {
      toast.error('Failed to submit resolution.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-navy py-6 px-4 max-w-md mx-auto space-y-5">
      {/* PWA Mobile Header */}
      <div className="flex items-center justify-between border-b border-gray-100 dark:border-navy-300 pb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-teal flex items-center justify-center text-white">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-heading font-bold text-sm text-navy dark:text-white">
              Field Dispatch PWA
            </h1>
            <span className="text-[11px] text-gray-400">
              {user ? user.full_name : 'Municipal Field Crew'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchTasks}
          className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-navy-300"
        >
          Refresh
        </button>
      </div>

      {/* Task Count Bar */}
      <div className="p-3 rounded-xl bg-saffron/10 border border-saffron/20 flex items-center justify-between text-xs">
        <span className="font-semibold text-navy dark:text-white">
          Active Field Assignments
        </span>
        <span className="px-2 py-0.5 rounded-full bg-saffron text-white font-bold text-[11px]">
          {tasks.length} Pending
        </span>
      </div>

      {/* Task Cards List */}
      <div className="space-y-3">
        {tasks.map((task) => (
          <div
            key={task.id}
            className="civic-card p-4 space-y-3 border border-gray-100 dark:border-navy-300 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-saffron">
                {task.tracking_id}
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                  task.priority === 'critical'
                    ? 'bg-coral/15 text-coral'
                    : 'bg-saffron/15 text-saffron'
                }`}
              >
                {task.priority}
              </span>
            </div>

            <div>
              <h3 className="font-heading font-bold text-sm text-navy dark:text-white">
                {task.title}
              </h3>
              <p className="text-xs text-gray-500 flex items-center gap-1 mt-1">
                <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                <span className="truncate">{task.address || 'Dehradun'}</span>
              </p>
            </div>

            {/* Quick Actions Bar */}
            <div className="flex gap-2 pt-2 border-t border-gray-50 dark:border-navy-400">
              <button
                type="button"
                onClick={() => handleOpenNavigate(task.latitude, task.longitude)}
                className="flex-1 py-2 px-3 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-navy-300 text-navy dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
              >
                <Navigation className="w-3.5 h-3.5 text-saffron" />
                <span>Navigate</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTask(task)}
                className="flex-1 py-2 px-3 rounded-xl bg-teal hover:bg-teal-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition shadow-sm"
              >
                <CheckCircle className="w-3.5 h-3.5" />
                <span>Resolve</span>
              </button>
            </div>
          </div>
        ))}

        {tasks.length === 0 && !isLoading && (
          <div className="text-center py-12 text-gray-400 text-xs">
            No active assignments. All complaints resolved!
          </div>
        )}
      </div>

      {/* Resolution & After-Photo Upload Modal */}
      {activeTask && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-white dark:bg-navy-400 rounded-t-3xl sm:rounded-3xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-navy-300">
              <div>
                <span className="font-mono text-xs font-bold text-saffron">
                  {activeTask.tracking_id}
                </span>
                <h3 className="font-heading font-bold text-sm text-navy dark:text-white">
                  Submit Resolution Proof
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveTask(null)}
                className="p-1.5 rounded-full hover:bg-gray-100 text-gray-400"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleResolveTask} className="space-y-4">
              {/* After-Photo Capture */}
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1.5">
                  After-Fix Photo Proof *
                </label>
                <input
                  type="file"
                  id="after-photo-input"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoSelect}
                  className="hidden"
                />

                {afterPreview ? (
                  <div className="relative aspect-video rounded-2xl overflow-hidden border border-teal/40">
                    <img
                      src={afterPreview}
                      alt="Resolution Proof"
                      className="w-full h-full object-cover"
                    />
                    <label
                      htmlFor="after-photo-input"
                      className="absolute bottom-2 right-2 px-3 py-1 bg-black/60 text-white rounded-lg text-xs cursor-pointer"
                    >
                      Retake
                    </label>
                  </div>
                ) : (
                  <label
                    htmlFor="after-photo-input"
                    className="border-2 border-dashed border-gray-300 dark:border-navy-300 rounded-2xl p-6 flex flex-col items-center justify-center cursor-pointer hover:border-teal transition text-center"
                  >
                    <div className="w-10 h-10 rounded-xl bg-teal/10 text-teal flex items-center justify-center mb-2">
                      <Camera className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-semibold text-teal">
                      Take After-Photo on Site
                    </span>
                    <span className="text-[11px] text-gray-400 mt-0.5">
                      Proof will be shared with citizen for closure verification
                    </span>
                  </label>
                )}
              </div>

              {/* Resolution Note */}
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">
                  Work Completed Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Cleared debris, repaired asphalt with bitumen mix..."
                  value={resolutionNote}
                  onChange={(e) => setResolutionNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-500 text-xs outline-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveTask(null)}
                  className="flex-1 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-2.5 rounded-xl bg-teal hover:bg-teal-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Check className="w-4 h-4" />
                  <span>{isSubmitting ? 'Submitting...' : 'Mark Resolved'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
