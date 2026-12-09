'use client'

import { CircleMarker, MapContainer, Popup, TileLayer } from 'react-leaflet'

export default function DonorLeafletMap() {
  return (
    <div className="animate-map-in h-[420px] overflow-hidden rounded-lg border border-border bg-surface">
      <MapContainer
        center={[8.370485, 124.86287]}
        zoom={14}
        scrollWheelZoom
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <CircleMarker
          center={[8.3717309, 124.8565153]}
          radius={10}
          pathOptions={{ color: '#B22222', fillColor: '#B22222', fillOpacity: 0.9 }}
        >
          <Popup>
            <div className="text-sm text-foreground">
              <p className="font-semibold">Municipal Health Office (MHO)</p>
              <p className="mt-1 text-xs text-muted">
                At/near Manolo Fortich Municipal Hall, Sayre Highway, Tankulan.
              </p>
            </div>
          </Popup>
        </CircleMarker>

        <CircleMarker
          center={[8.369239, 124.869224]}
          radius={10}
          pathOptions={{ color: '#4682B4', fillColor: '#4682B4', fillOpacity: 0.9 }}
        >
          <Popup>
            <div className="text-sm text-foreground">
              <p className="font-semibold">Barangay Tankulan Covered Court</p>
              <p className="mt-1 text-xs text-muted">Blood donation venue</p>
            </div>
          </Popup>
        </CircleMarker>
      </MapContainer>
    </div>
  )
}
