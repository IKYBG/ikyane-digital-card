import type { SVGProps } from 'react';

/** A subpixel lip gives even the finest filaments room for a lit and shaded side. */
function MetalSurface({ fill, ...props }: SVGProps<SVGUseElement>) {
  return (
    <use
      fill={fill}
      stroke={fill}
      strokeWidth=".6"
      strokeLinejoin="round"
      {...props}
    />
  );
}

// Shared with the offline lighting pass in scripts/design/bake-relief.mjs.
export function OrnamentGeometry({
  id,
  outline,
  bannerDepth,
  thumbnail,
}: {
  id: string;
  outline: string;
  bannerDepth: number;
  thumbnail: boolean;
}) {
  return (
    <>
      <defs>
        {/* A static shared silhouette is painted once. Motion only composites
            this surface; the lighting and path are not animated per frame. */}
        <path id={`${id}-contour`} d={outline} fillRule="evenodd" />
        {/* A static rounded height field gives the filaments an actual lighting
            response. It is composited as a single surface during the CSS drift. */}
        {!thumbnail && (
          <filter
            id={`${id}-polished`}
            x="-36"
            y="-52"
            width="432"
            height="624"
            filterUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
          >
            <feGaussianBlur
              in="SourceAlpha"
              stdDeviation=".65"
              result="height"
            />
            <feDiffuseLighting
              in="height"
              surfaceScale="1.8"
              diffuseConstant=".9"
              lightingColor="#fff"
              result="diffuse"
            >
              <feDistantLight azimuth="235" elevation="48" />
            </feDiffuseLighting>
            <feComposite
              in="diffuse"
              in2="SourceGraphic"
              operator="arithmetic"
              k1=".75"
              k2="0"
              k3=".35"
              k4="0"
              result="body"
            />
            <feSpecularLighting
              in="height"
              surfaceScale="1.8"
              specularConstant="1.15"
              specularExponent="12"
              lightingColor="var(--metal-light)"
              result="specular"
            >
              <feDistantLight azimuth="235" elevation="48" />
            </feSpecularLighting>
            <feComposite
              in="specular"
              in2="SourceAlpha"
              operator="in"
              result="reflection"
            />
            <feComposite
              in="body"
              in2="reflection"
              operator="arithmetic"
              k1="0"
              k2="1"
              k3="1"
              k4="0"
              result="metal"
            />
            <feComposite in="metal" in2="SourceAlpha" operator="in" />
          </filter>
        )}
        {!thumbnail && (
          <>
            {/* Keep the frame outside the photo crisp; soften only its inner filaments. */}
            <linearGradient id={`${id}-photo-sides`}>
              <stop offset="0" stopColor="#fff" />
              <stop offset=".025" stopColor="#ddd" />
              <stop offset=".07" stopColor="#ccc" />
              <stop offset=".93" stopColor="#ccc" />
              <stop offset=".975" stopColor="#ddd" />
              <stop offset="1" stopColor="#fff" />
            </linearGradient>
            <linearGradient id={`${id}-photo-ends`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff" />
              <stop offset=".1" stopColor="#fff" stopOpacity="0" />
              <stop offset=".78" stopColor="#fff" stopOpacity="0" />
              <stop offset="1" stopColor="#fff" />
            </linearGradient>
            <mask
              id={`${id}-photo-clearance`}
              maskUnits="userSpaceOnUse"
              x="-36"
              y="-52"
              width="432"
              height="624"
              style={{ maskType: 'luminance' }}
            >
              <rect x="-36" y="-52" width="432" height="624" fill="#fff" />
              <rect
                width="360"
                height={bannerDepth}
                fill={`url(#${id}-photo-sides)`}
              />
              <rect
                width="360"
                height={bannerDepth}
                fill={`url(#${id}-photo-ends)`}
              />
            </mask>
          </>
        )}
        {/* One continuous material: threshold bands made smooth curves look chipped. */}
        <linearGradient
          id={`${id}-material`}
          x1="0"
          y1="0"
          x2="180"
          y2="260"
          gradientUnits="userSpaceOnUse"
          spreadMethod="reflect"
        >
          <stop offset="0" stopColor="var(--metal-body)" />
          <stop offset=".28" stopColor="var(--metal-body)" />
          <stop offset=".42" stopColor="var(--ornament-2)" />
          <stop offset=".5" stopColor="var(--ornament-4)" />
          <stop offset=".58" stopColor="var(--ornament-2)" />
          <stop offset=".72" stopColor="var(--metal-body)" />
          <stop offset="1" stopColor="var(--metal-body)" />
        </linearGradient>
      </defs>
      {thumbnail ? (
        <MetalSurface href={`#${id}-contour`} fill={`url(#${id}-material)`} />
      ) : (
        <g mask={`url(#${id}-photo-clearance)`}>
          {/* A tight contact shadow follows the metal, without a luminous halo. */}
          <MetalSurface
            href={`#${id}-contour`}
            transform="translate(.6 1.2)"
            fill="var(--metal-shadow)"
            stroke="var(--metal-shadow)"
            strokeWidth="1.4"
            strokeLinejoin="round"
            opacity=".22"
          />
          <MetalSurface
            href={`#${id}-contour`}
            transform="translate(.35 .7)"
            fill="var(--metal-shadow)"
            opacity=".85"
          />
          <MetalSurface
            href={`#${id}-contour`}
            fill={`url(#${id}-material)`}
            filter={`url(#${id}-polished)`}
          />
        </g>
      )}
    </>
  );
}
