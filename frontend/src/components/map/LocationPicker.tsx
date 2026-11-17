import React, { useEffect, useState, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import L from './LeafletFix';
import { Locate, Search, AlertTriangle, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';

interface LocationPickerProps {
  latitude: number;
  longitude: number;
  address?: string;
  exifLat?: number | null;
  exifLon?: number | null;
  onChange: (data: {
    latitude: number;
    longitude: number;
    address: string;
    wardName?: string;
    warning?: string | null;
  }) => void;
}

function MapUpdater({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
}

function DraggablePin({
  position,
  onDragEnd,
}: {
  position: [number, number];
  onDragEnd: (lat: number, lon: number) => void;
}) {
  const markerRef = React.useRef<L.Marker>(null);

  const eventHandlers = useMemo(
    () => ({
      dragend() {
        const marker = markerRef.current;
        if (marker != null) {
          const latLng = marker.getLatLng();
          onDragEnd(latLng.lat, latLng.lng);
        }
      },
    }),
    [onDragEnd],
  );

  useMapEvents({
    click(e) {
      onDragEnd(e.latlng.lat, e.latlng.lng);
    },
  });

  return (
    <Marker
      draggable={true}
      eventHandlers={eventHandlers}
      position={position}
      ref={markerRef}
    />
  );
}

export default function LocationPicker({
  latitude,
  longitude,
  address = '',
  exifLat,
  exifLon,
  onChange,
}: LocationPickerProps) {
  const [currentPos, setCurrentPos] = useState<[number, number]>([latitude, longitude]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Array<{ display_name: string; latitude: number; longitude: number }>>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [wardInfo, setWardInfo] = useState<string | null>(null);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);

  // Sync internal position if parent props change significantly
  useEffect(() => {
    if (Math.abs(latitude - currentPos[0]) > 0.0001 || Math.abs(longitude - currentPos[1]) > 0.0001) {
      setCurrentPos([latitude, longitude]);
    }
  }, [latitude, longitude]);

  const handleCoordinatesChange = async (lat: number, lon: number) => {
    setCurrentPos([lat, lon]);
    let resolvedAddr = address;
    let detectedWard = undefined;
    let warning: string | null = null;

    try {
      const { data } = await api.get('/geo/reverse', {
        params: { lat, lon },
      });
      resolvedAddr = data.address || `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
      if (data.ward) {
        detectedWard = data.ward.name;
        setWardInfo(data.ward.name);
      } else {
        setWardInfo(null);
      }
      if (!data.is_within_city_boundary) {
        warning = 'Warning: This point is outside the Dehradun municipal boundary.';
      }
    } catch {
      resolvedAddr = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
    }

    // Check EXIF distance mismatch
    if (exifLat != null && exifLon != null) {
      try {
        const { data: gpsCheck } = await api.post('/geo/verify-gps', {
          exif_latitude: exifLat,
          exif_longitude: exifLon,
          pin_latitude: lat,
          pin_longitude: lon,
          threshold_m: 300,
        });
        if (gpsCheck.mismatch && gpsCheck.warning) {
          warning = (warning ? `${warning} ` : '') + gpsCheck.warning;
        }
      } catch {
        // Ignore verify failure
      }
    }

    setWarningMessage(warning);
    onChange({
      latitude: lat,
      longitude: lon,
      address: resolvedAddr,
      wardName: detectedWard,
      warning,
    });
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        handleCoordinatesChange(pos.coords.latitude, pos.coords.longitude);
      },
      (err) => {
        console.warn('Geolocation error:', err);
        alert('Could not retrieve your location. Please drop a pin on the map.');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim() || searchQuery.length < 2) return;
    setIsSearching(true);
    try {
      const { data } = await api.get('/geo/search', {
        params: { q: searchQuery },
      });
      setSearchResults(data);
    } catch {
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectSearchResult = (res: { display_name: string; latitude: number; longitude: number }) => {
    setSearchResults([]);
    setSearchQuery('');
    handleCoordinatesChange(res.latitude, res.longitude);
  };

  return (
    <div className="space-y-3">
      {/* Top Search & GPS Actions */}
      <div className="flex flex-col sm:flex-row gap-2 relative">
        <form onSubmit={handleSearch} className="flex-1 relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search landmark, street or area..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-400 text-sm focus:ring-2 focus:ring-saffron outline-none"
          />
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <button
            type="submit"
            disabled={isSearching}
            className="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1 bg-gray-100 hover:bg-gray-200 dark:bg-navy-300 rounded-lg text-xs font-medium"
          >
            {isSearching ? '...' : 'Search'}
          </button>
        </form>

        <button
          type="button"
          onClick={handleUseMyLocation}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-navy-400 border border-gray-200 dark:border-navy-300 hover:bg-gray-50 text-sm font-medium text-navy dark:text-white transition"
        >
          <Locate className="w-4 h-4 text-saffron" />
          <span>Use My Location</span>
        </button>

        {/* Search Results Dropdown */}
        {searchResults.length > 0 && (
          <div className="absolute top-12 left-0 right-0 z-[1000] bg-white dark:bg-navy-400 border border-gray-200 dark:border-navy-300 rounded-xl shadow-lg max-h-60 overflow-y-auto">
            {searchResults.map((r, i) => (
              <button
                key={i}
                type="button"
                onClick={() => handleSelectSearchResult(r)}
                className="w-full text-left px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-navy-300 border-b last:border-0 border-gray-100 dark:border-navy-400 text-xs text-navy dark:text-gray-200"
              >
                {r.display_name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Map Container */}
      <div className="h-[280px] sm:h-[320px] rounded-2xl overflow-hidden border border-gray-200 dark:border-navy-300 relative z-0">
        <MapContainer
          center={currentPos}
          zoom={14}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapUpdater center={currentPos} />
          <DraggablePin position={currentPos} onDragEnd={handleCoordinatesChange} />
        </MapContainer>
        <div className="absolute bottom-2 left-2 z-[400] bg-white/90 dark:bg-navy-500/90 backdrop-blur px-3 py-1.5 rounded-lg shadow text-xs font-mono text-gray-700 dark:text-gray-300">
          Pin: {currentPos[0].toFixed(5)}, {currentPos[1].toFixed(5)}
        </div>
      </div>

      {/* Info and Warning Banners */}
      {warningMessage && (
        <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <span>{warningMessage}</span>
        </div>
      )}

      {wardInfo && (
        <div className="p-2.5 bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 rounded-xl flex items-center justify-between text-xs text-teal-800 dark:text-teal-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <span>Ward Detected: <strong>{wardInfo}</strong></span>
          </div>
          <span className="text-[11px] opacity-75">Auto-assigned</span>
        </div>
      )}
    </div>
  );
}
