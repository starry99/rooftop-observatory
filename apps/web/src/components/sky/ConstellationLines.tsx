import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { OBSERVER_LAT, equatorialAtZeroLstToVector3 } from "../../utils/astronomy";
import { useObservatoryStore } from "../../store/useObservatoryStore";

interface ConstellationFeature {
  id: string;
  geometry: {
    type: "MultiLineString";
    coordinates: Array<Array<[number, number]>>;
  };
}

interface ConstellationGeoJson {
  type: "FeatureCollection";
  features: ConstellationFeature[];
}

export function ConstellationLines({ skyRadius = 188 }: { skyRadius?: number }) {
  const showConstellations = useObservatoryStore((s) => s.showConstellations);
  const [data, setData] = useState<ConstellationGeoJson | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/data/constellations.lines.json")
      .then((res) => res.json())
      .then((json: ConstellationGeoJson) => {
        if (!cancelled) setData(json);
      })
      .catch(() => {
        // ignore if unavailable
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const geometry = useMemo(() => {
    if (!data) return null;
    const vertices: number[] = [];

    for (const feature of data.features) {
      if (!feature.geometry || feature.geometry.type !== "MultiLineString") continue;
      for (const polyline of feature.geometry.coordinates) {
        for (let i = 0; i < polyline.length - 1; i++) {
          const [ra1, dec1] = polyline[i];
          const [ra2, dec2] = polyline[i + 1];
          const v1 = equatorialAtZeroLstToVector3(ra1, dec1, OBSERVER_LAT, skyRadius);
          const v2 = equatorialAtZeroLstToVector3(ra2, dec2, OBSERVER_LAT, skyRadius);
          vertices.push(v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
        }
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    return geom;
  }, [data, skyRadius]);

  if (!geometry) return null;

  return (
    <lineSegments geometry={geometry} visible={showConstellations} frustumCulled={false}>
      <lineBasicMaterial
        color="#7dd3fc"
        transparent
        opacity={0.34}
        depthWrite={false}
      />
    </lineSegments>
  );
}
