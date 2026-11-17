import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Camera,
  MapPin,
  CheckCircle,
  ArrowRight,
  ArrowLeft,
  Mic,
  MicOff,
  Copy,
  Check,
} from 'lucide-react';
import toast from 'react-hot-toast';

import PhotoUpload, { UploadedMediaItem } from '../components/complaint/PhotoUpload';
import LocationPicker from '../components/map/LocationPicker';
import AITriageChips, { AITriageResult } from '../components/complaint/AITriageChips';
import api, { getApiUrl, getMediaUrl } from '../services/api';
import { useAuthStore } from '../stores/authStore';

export const COMPLAINT_CATEGORIES = [
  { id: 'pothole_road_damage', label: 'Pothole & Road Damage', icon: '🕳️' },
  { id: 'garbage_dump', label: 'Garbage Dump', icon: '🗑️' },
  { id: 'overflowing_bin', label: 'Overflowing Bin', icon: '📦' },
  { id: 'broken_streetlight', label: 'Broken Streetlight', icon: '💡' },
  { id: 'water_leakage', label: 'Water Pipe Leakage', icon: '🚰' },
  { id: 'sewer_overflow', label: 'Sewer Overflow', icon: '💧' },
  { id: 'waterlogging_drain_blockage', label: 'Drain Blockage & Waterlogging', icon: '🌊' },
  { id: 'illegal_dumping_burning', label: 'Illegal Dumping / Burning', icon: '🔥' },
  { id: 'damaged_footpath', label: 'Damaged Footpath', icon: '🚶' },
  { id: 'fallen_tree', label: 'Fallen Tree / Branches', icon: '🌳' },
  { id: 'stray_animals', label: 'Stray Animal Nuisance', icon: '🐕' },
  { id: 'open_manhole', label: 'Open Manhole (Hazard)', icon: '⚠️' },
  { id: 'encroachment', label: 'Public Encroachment', icon: '🚧' },
  { id: 'noise_air_pollution', label: 'Noise / Air Pollution', icon: '📢' },
  { id: 'landslide_debris_on_road', label: 'Landslide / Road Debris', icon: '⛰️' },
  { id: 'other', label: 'Other Civic Issue', icon: '📋' },
];

export default function ReportPage() {
  const { isAuthenticated } = useAuthStore();

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const [mediaList, setMediaList] = useState<UploadedMediaItem[]>([]);
  const [exifCoords, setExifCoords] = useState<{ lat: number; lon: number } | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('pothole_road_damage');
  const [latitude, setLatitude] = useState(30.3165);
  const [longitude, setLongitude] = useState(78.0322);
  const [address, setAddress] = useState('Dehradun, Uttarakhand');
  const [wardName, setWardName] = useState<string | undefined>('Clock Tower & Paltan Bazaar');
  const [isAnonymous, setIsAnonymous] = useState(!isAuthenticated);

  // Speech Recognition state
  const [isListening, setIsListening] = useState(false);

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [aiTriage, setAiTriage] = useState<AITriageResult | null>(null);
  const [createdComplaint, setCreatedComplaint] = useState<{
    id: number;
    tracking_id: string;
    category: string;
    status: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const runAiTriage = async (newMedia = mediaList, customTitle = title) => {
    try {
      const firstPhoto = newMedia[0];
      const payload: { title: string; description?: string; file_path?: string; latitude?: number; longitude?: number } = {
        title: customTitle || 'Civic Grievance',
        description: description || undefined,
        file_path: firstPhoto ? firstPhoto.file_path : undefined,
        latitude,
        longitude,
      };
      const { data } = await api.post('/triage/preview', payload);
      setAiTriage(data);
      if (data.category && (!category || category === 'pothole_road_damage')) {
        setCategory(data.category);
      }
    } catch {
      // Ignore background triage preview failure
    }
  };

  const handleExifGpsFound = (lat: number, lon: number) => {
    setExifCoords({ lat, lon });
    setLatitude(lat);
    setLongitude(lon);
    toast.success('Found GPS location in photo! Map location updated.');
  };

  const handleVoiceInput = () => {
    const SpeechRecognition =
      (window as unknown as { SpeechRecognition?: any }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      toast.error('Voice-to-text is not supported by your browser.');
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-IN';

      recognition.onstart = () => {
        setIsListening(true);
        toast('Listening... Speak now', { icon: '🎙️' });
      };

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setDescription((prev) => (prev ? `${prev} ${transcript}` : transcript));
        setIsListening(false);
      };

      recognition.onerror = () => {
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleSubmit = async () => {
    if (!title.trim() || title.length < 5) {
      toast.error('Please enter a descriptive title (at least 5 characters).');
      setCurrentStep(1);
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        title,
        description: description || undefined,
        category,
        latitude,
        longitude,
        address,
        is_anonymous: isAnonymous,
        media_items: mediaList.map((m) => ({
          file_path: m.file_path,
          file_name: m.file_name,
          file_size: m.file_size,
          mime_type: m.mime_type,
          media_type: m.media_type || 'before',
          image_hash: m.image_hash,
        })),
      };

      const { data } = await api.post('/complaints', payload);
      setCreatedComplaint(data);
      toast.success('Complaint submitted successfully!');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        'Failed to submit complaint. Please try again.';
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyTrackingId = () => {
    if (!createdComplaint) return;
    navigator.clipboard.writeText(createdComplaint.tracking_id);
    setCopied(true);
    toast.success('Tracking ID copied to clipboard!');
    setTimeout(() => setCopied(false), 2000);
  };

  // Success view
  if (createdComplaint) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-navy py-12 px-4 sm:px-6">
        <div className="max-w-xl mx-auto civic-card text-center py-10 space-y-6">
          <div className="w-16 h-16 bg-teal/10 rounded-full flex items-center justify-center mx-auto text-teal">
            <CheckCircle className="w-10 h-10" />
          </div>

          <div>
            <h1 className="font-heading text-2xl font-bold text-navy dark:text-white">
              Grievance Registered!
            </h1>
            <p className="mt-2 text-sm text-navy-300 dark:text-gray-400">
              Your report has been queued for AI triage and municipal dispatch.
            </p>
          </div>

          <div className="p-4 bg-gray-50 dark:bg-navy-500 rounded-2xl border border-gray-100 dark:border-navy-300">
            <span className="text-xs uppercase tracking-wider font-semibold text-gray-400 block mb-1">
              Your Public Tracking ID
            </span>
            <div className="flex items-center justify-center gap-3">
              <span className="font-mono text-2xl sm:text-3xl font-bold text-saffron tracking-wider">
                {createdComplaint.tracking_id}
              </span>
              <button
                type="button"
                onClick={handleCopyTrackingId}
                className="p-2 hover:bg-white dark:hover:bg-navy-400 rounded-xl transition text-gray-500"
                title="Copy tracking ID"
              >
                {copied ? <Check className="w-5 h-5 text-teal" /> : <Copy className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* QR Code preview */}
          <div className="pt-2 flex flex-col items-center">
            <div className="p-3 bg-white rounded-2xl shadow-sm border border-gray-100 inline-block">
              <img
                src={getApiUrl(`/api/v1/complaints/${createdComplaint.id}/qr`)}
                alt="Complaint Tracking QR"
                className="w-36 h-36 mx-auto"
              />
            </div>
            <span className="text-xs text-gray-400 mt-2">
              Scan to track resolution from mobile
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-4">
            <Link
              to={`/track/${createdComplaint.tracking_id}`}
              className="flex-1 py-3 px-4 rounded-xl bg-saffron hover:bg-saffron-500 text-white font-semibold text-sm transition shadow-sm"
            >
              Track Live Status
            </Link>
            <button
              type="button"
              onClick={() => {
                setCreatedComplaint(null);
                setMediaList([]);
                setTitle('');
                setDescription('');
                setCurrentStep(1);
              }}
              className="py-3 px-4 rounded-xl border border-gray-200 dark:border-navy-300 hover:bg-gray-50 dark:hover:bg-navy-400 text-sm font-medium transition"
            >
              Report Another Problem
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-navy py-8 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header Navigation */}
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-navy-300 hover:text-navy dark:text-gray-400 dark:hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Cancel</span>
          </Link>
          <span className="font-heading font-bold text-lg text-navy dark:text-white">
            CivicAI Report
          </span>
          <div className="w-16" />
        </div>

        {/* 3-Step Wizard Progress Bar */}
        <div className="civic-card p-4">
          <div className="flex items-center justify-between relative">
            {[
              { num: 1, label: 'Snap', icon: Camera },
              { num: 2, label: 'Locate', icon: MapPin },
              { num: 3, label: 'Confirm', icon: CheckCircle },
            ].map((step) => {
              const isActive = currentStep === step.num;
              const isPast = currentStep > step.num;
              return (
                <button
                  key={step.num}
                  type="button"
                  onClick={() => setCurrentStep(step.num as 1 | 2 | 3)}
                  className="flex items-center gap-2.5 z-10 group"
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center font-heading font-semibold text-sm transition-all ${
                      isActive
                        ? 'bg-saffron text-white shadow-md shadow-saffron/30 scale-105'
                        : isPast
                        ? 'bg-teal text-white'
                        : 'bg-gray-100 dark:bg-navy-300 text-gray-500'
                    }`}
                  >
                    {isPast ? <Check className="w-4 h-4" /> : step.num}
                  </div>
                  <span
                    className={`text-sm font-medium hidden sm:inline ${
                      isActive
                        ? 'text-navy dark:text-white font-semibold'
                        : 'text-gray-400'
                    }`}
                  >
                    {step.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step Contents */}
        <AnimatePresence mode="wait">
          {currentStep === 1 && (
            <motion.div
              key="step-1"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              className="civic-card space-y-5"
            >
              <div>
                <h2 className="font-heading text-lg font-bold text-navy dark:text-white">
                  Step 1: Snap & Describe
                </h2>
                <p className="text-xs text-navy-300 dark:text-gray-400 mt-1">
                  Upload up to 4 photos of the problem. GPS tags in photos auto-fill location.
                </p>
              </div>

              {/* Photo Upload Zone */}
              <PhotoUpload
                mediaList={mediaList}
                onChange={(newMedia) => {
                  setMediaList(newMedia);
                  if (newMedia.length > 0) {
                    runAiTriage(newMedia);
                  }
                }}
                onExifGpsFound={handleExifGpsFound}
              />

              {/* Real-Time Animated AI Triage Chips (F2) */}
              <AITriageChips
                triage={aiTriage}
                selectedCategory={category}
                onCategorySelect={(cat) => setCategory(cat)}
              />

              {/* Category Selector */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">
                  Category
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {COMPLAINT_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`p-2.5 rounded-xl border text-left flex flex-col items-start gap-1 transition ${
                        category === cat.id
                          ? 'border-saffron bg-saffron/10 text-navy dark:text-white ring-1 ring-saffron'
                          : 'border-gray-200 dark:border-navy-300 hover:bg-gray-50 dark:hover:bg-navy-300 text-gray-700 dark:text-gray-300'
                      }`}
                    >
                      <span className="text-lg">{cat.icon}</span>
                      <span className="text-xs font-medium line-clamp-1">{cat.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Title input */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1">
                  Issue Summary *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Deep pothole causing near accidents near clock tower"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-400 text-sm focus:ring-2 focus:ring-saffron outline-none"
                />
              </div>

              {/* Description with voice input */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Additional Details (Optional)
                  </label>
                  <button
                    type="button"
                    onClick={handleVoiceInput}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                      isListening
                        ? 'bg-coral text-white animate-pulse'
                        : 'bg-gray-100 hover:bg-gray-200 dark:bg-navy-300 text-gray-700 dark:text-gray-200'
                    }`}
                  >
                    {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-saffron" />}
                    <span>{isListening ? 'Stop' : 'Voice Input'}</span>
                  </button>
                </div>
                <textarea
                  rows={3}
                  placeholder="Describe damage severity, nearby landmarks, or any hazard..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-400 text-sm focus:ring-2 focus:ring-saffron outline-none"
                />
              </div>

              {/* Next step button */}
              <button
                type="button"
                onClick={() => {
                  if (!title.trim() || title.length < 5) {
                    toast.error('Please enter a descriptive title (at least 5 characters).');
                    return;
                  }
                  setCurrentStep(2);
                }}
                className="w-full py-3.5 rounded-xl bg-saffron hover:bg-saffron-500 text-white font-semibold flex items-center justify-center gap-2 shadow-sm transition"
              >
                <span>Continue to Location</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </motion.div>
          )}

          {currentStep === 2 && (
            <motion.div
              key="step-2"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              className="civic-card space-y-5"
            >
              <div>
                <h2 className="font-heading text-lg font-bold text-navy dark:text-white">
                  Step 2: Pin Location
                </h2>
                <p className="text-xs text-navy-300 dark:text-gray-400 mt-1">
                  Drag pin or search address. City ward is detected automatically.
                </p>
              </div>

              {/* Map with location picker */}
              <LocationPicker
                latitude={latitude}
                longitude={longitude}
                address={address}
                exifLat={exifCoords?.lat}
                exifLon={exifCoords?.lon}
                onChange={(loc) => {
                  setLatitude(loc.latitude);
                  setLongitude(loc.longitude);
                  setAddress(loc.address);
                  if (loc.wardName) setWardName(loc.wardName);
                }}
              />

              {/* Resolved address preview */}
              <div className="p-3 bg-gray-50 dark:bg-navy-500 rounded-xl border border-gray-100 dark:border-navy-300">
                <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block mb-1">
                  Detected Address & Ward
                </span>
                <p className="text-xs text-navy dark:text-gray-200 font-medium">
                  {address}
                </p>
                {wardName && (
                  <p className="text-xs text-teal font-semibold mt-1">
                    Ward: {wardName}
                  </p>
                )}
              </div>

              {/* Navigation buttons */}
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  className="py-3 px-5 rounded-xl border border-gray-200 dark:border-navy-300 text-sm font-medium hover:bg-gray-50 dark:hover:bg-navy-300 transition"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentStep(3)}
                  className="flex-1 py-3.5 rounded-xl bg-saffron hover:bg-saffron-500 text-white font-semibold flex items-center justify-center gap-2 shadow-sm transition"
                >
                  <span>Review & Confirm</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}

          {currentStep === 3 && (
            <motion.div
              key="step-3"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              className="civic-card space-y-6"
            >
              <div>
                <h2 className="font-heading text-lg font-bold text-navy dark:text-white">
                  Step 3: Review & Submit
                </h2>
                <p className="text-xs text-navy-300 dark:text-gray-400 mt-1">
                  Confirm the details below. You will receive an instant tracking ID.
                </p>
              </div>

              {/* Summary Overview */}
              <div className="space-y-3 divide-y divide-gray-100 dark:divide-navy-300">
                <div className="pb-3 flex justify-between items-start gap-4">
                  <div>
                    <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
                      Title
                    </span>
                    <h3 className="text-sm font-bold text-navy dark:text-white mt-0.5">
                      {title}
                    </h3>
                  </div>
                  <span className="px-3 py-1 bg-saffron/10 text-saffron text-xs font-semibold rounded-full shrink-0">
                    {COMPLAINT_CATEGORIES.find((c) => c.id === category)?.label || category}
                  </span>
                </div>

                {description && (
                  <div className="py-3">
                    <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
                      Details
                    </span>
                    <p className="text-xs text-navy-300 dark:text-gray-300 mt-0.5">
                      {description}
                    </p>
                  </div>
                )}

                <div className="py-3">
                  <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
                    Location & Ward
                  </span>
                  <p className="text-xs text-navy dark:text-gray-200 font-medium mt-0.5">
                    {address}
                  </p>
                  {wardName && (
                    <span className="inline-block mt-1 text-xs text-teal font-semibold">
                      Ward: {wardName}
                    </span>
                  )}
                </div>

                {/* Photos preview */}
                {mediaList.length > 0 && (
                  <div className="py-3">
                    <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block mb-2">
                      Attached Photos ({mediaList.length})
                    </span>
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {mediaList.map((m, idx) => (
                        <img
                          key={idx}
                          src={m.previewUrl || getMediaUrl(m.file_path)}
                          alt="Evidence"
                          className="w-16 h-16 rounded-xl object-cover border border-gray-200 dark:border-navy-300"
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Anonymous Toggle */}
                <div className="pt-3 flex items-center justify-between">
                  <div>
                    <span className="text-sm font-semibold text-navy dark:text-white block">
                      Report Anonymously
                    </span>
                    <span className="text-xs text-gray-400">
                      Your identity will not be shared publicly or with officers.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                    className="w-5 h-5 accent-saffron rounded cursor-pointer"
                  />
                </div>
              </div>

              {/* Submit Action Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setCurrentStep(2)}
                  className="py-3 px-5 rounded-xl border border-gray-200 dark:border-navy-300 text-sm font-medium hover:bg-gray-50 dark:hover:bg-navy-300 transition"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleSubmit}
                  className="flex-1 py-3.5 rounded-xl bg-saffron hover:bg-saffron-500 disabled:opacity-50 text-white font-semibold flex items-center justify-center gap-2 shadow-sm transition"
                >
                  {isSubmitting ? (
                    <span>Registering Grievance...</span>
                  ) : (
                    <>
                      <span>Submit Grievance</span>
                      <Check className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
