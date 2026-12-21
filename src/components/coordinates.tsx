"use client";

import { useState } from "react";
import { Field } from "./ui";
import { mapsPreview } from "@/lib/utils";
import { yangonBounds } from "@/data/townships";

export function Coordinates({
  lat = "",
  lng = "",
}: {
  lat?: number | "";
  lng?: number | "";
}) {
  const [latitude, setLatitude] = useState(String(lat));
  const [longitude, setLongitude] = useState(String(lng));
  const valid =
    Number(latitude) >= yangonBounds.south &&
    Number(latitude) <= yangonBounds.north &&
    Number(longitude) >= yangonBounds.west &&
    Number(longitude) <= yangonBounds.east;

  return (
    <fieldset className="stack">
      <legend className="font-bold">Map pin</legend>
      <p className="muted">
        Open Google Maps and pin your shop. Copy the two numbers shown for the
        pin, with latitude first.
      </p>
      <div className="field-grid">
        <Field label="Latitude">
          <input
            name="latitude"
            inputMode="decimal"
            placeholder="16.815"
            value={latitude}
            onChange={(event) => setLatitude(event.target.value)}
            required
          />
        </Field>
        <Field label="Longitude">
          <input
            name="longitude"
            inputMode="decimal"
            placeholder="96.13"
            value={longitude}
            onChange={(event) => setLongitude(event.target.value)}
            required
          />
        </Field>
      </div>
      {valid && (
        <a
          className="text-link"
          href={mapsPreview(Number(latitude), Number(longitude))}
          target="_blank"
          rel="noopener noreferrer"
        >
          Preview pin in Google Maps
        </a>
      )}
    </fieldset>
  );
}
