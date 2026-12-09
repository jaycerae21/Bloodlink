'use client'

import { useEffect } from 'react'
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet'

export type BarangayCoverageItem = {
  readonly name: string
  readonly lat: number
  readonly lng: number
  readonly tone: string
  count: number
}

function MapFocus({ center }: { center: [number, number] }) {
  const map = useMap()

  useEffect(() => {
    map.flyTo(center, 13)
  }, [center, map])

  return null
}

export default function AdminLeafletMap({
  areas,
  selectedName,
  selectedCenter,
  onSelectArea,
}: {
  areas: BarangayCoverageItem[]
  selectedName: string
  selectedCenter: [number, number]
  onSelectArea: (name: string) => void
}) {
  return (
    <div className="animate-map-in h-[420px] overflow-hidden rounded-lg border border-border bg-surface">
      <MapContainer center={[8.37, 124.87]} zoom={12} scrollWheelZoom className="h-full w-full">
        <MapFocus center={selectedCenter} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {areas.map((area) => {
          const isSelected = area.name === selectedName

          return (
            <CircleMarker
              key={area.name}
              center={[area.lat, area.lng]}
              radius={Math.max(8, Math.min(20, 8 + area.count * 2))}
              pathOptions={{
                color: isSelected ? '#111111' : area.tone,
                fillColor: area.tone,
                fillOpacity: isSelected ? 1 : 0.78,
                weight: isSelected ? 3 : 2,
              }}
              eventHandlers={{ click: () => onSelectArea(area.name) }}
            >
              <Popup>
                <button
                  type="button"
                  onClick={() => onSelectArea(area.name)}
                  className="text-left"
                >
                  <p className="font-semibold text-foreground">{area.name}</p>
                  <p className="text-xs font-medium text-primary">
                    {area.count} active donor(s)
                  </p>
                </button>
              </Popup>
            </CircleMarker>
          )
        })}
      </MapContainer>
    </div>
  )
}
