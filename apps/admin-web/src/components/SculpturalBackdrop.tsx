export function SculpturalBackdrop() {
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
        backgroundColor: '#060607',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(ellipse 85% 60% at 52% -8%, rgba(255,255,255,0.065), transparent 62%), radial-gradient(ellipse 65% 50% at 88% 85%, rgba(212,212,216,0.045), transparent 60%)',
        }}
      />

      <svg
        viewBox="0 0 1600 1000"
        preserveAspectRatio="xMidYMid slice"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          display: 'block',
        }}
      >
        <defs>
          <filter id="adm-blur-wide" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="28" />
          </filter>
          <filter id="adm-blur-mid" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="12" />
          </filter>
          <filter id="adm-blur-rim" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="1.8" />
          </filter>

          <linearGradient id="adm-ribbon-body-1" x1="0%" y1="0%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="#09090B" />
            <stop offset="32%" stopColor="#1B1B20" />
            <stop offset="65%" stopColor="#121216" />
            <stop offset="100%" stopColor="#08080A" />
          </linearGradient>

          <linearGradient id="adm-ribbon-sheen-1" x1="5%" y1="0%" x2="95%" y2="75%">
            <stop offset="0%" stopColor="#18181B" stopOpacity="0" />
            <stop offset="28%" stopColor="#52525B" stopOpacity="0.65" />
            <stop offset="52%" stopColor="#A1A1AA" stopOpacity="0.45" />
            <stop offset="78%" stopColor="#27272A" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#09090B" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="adm-spec-rim-1" x1="0%" y1="0%" x2="100%" y2="70%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="24%" stopColor="#E4E4E7" stopOpacity="0.55" />
            <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.72" />
            <stop offset="74%" stopColor="#A1A1AA" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="adm-ribbon-body-2" x1="0%" y1="100%" x2="100%" y2="15%">
            <stop offset="0%" stopColor="#08080A" />
            <stop offset="45%" stopColor="#19191E" />
            <stop offset="80%" stopColor="#101013" />
            <stop offset="100%" stopColor="#070709" />
          </linearGradient>

          <linearGradient id="adm-ribbon-sheen-2" x1="0%" y1="90%" x2="100%" y2="15%">
            <stop offset="0%" stopColor="#27272A" stopOpacity="0" />
            <stop offset="38%" stopColor="#52525B" stopOpacity="0.52" />
            <stop offset="68%" stopColor="#D4D4D8" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#18181B" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="adm-spec-rim-2" x1="0%" y1="90%" x2="100%" y2="20%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="35%" stopColor="#D4D4D8" stopOpacity="0.34" />
            <stop offset="66%" stopColor="#FFFFFF" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          <radialGradient id="adm-vignette" cx="50%" cy="50%" r="72%">
            <stop offset="45%" stopColor="#050506" stopOpacity="0" />
            <stop offset="100%" stopColor="#040405" stopOpacity="0.72" />
          </radialGradient>
        </defs>

        <path
          d="M -160 880 C 260 690, 740 940, 1660 390"
          fill="none"
          stroke="#020203"
          strokeWidth="290"
          filter="url(#adm-blur-wide)"
        />
        <path
          d="M -160 880 C 260 690, 740 940, 1660 390"
          fill="none"
          stroke="url(#adm-ribbon-body-2)"
          strokeWidth="205"
          strokeLinecap="round"
        />
        <path
          d="M -150 850 C 270 660, 750 910, 1660 362"
          fill="none"
          stroke="url(#adm-ribbon-sheen-2)"
          strokeWidth="54"
          filter="url(#adm-blur-mid)"
        />
        <path
          d="M -140 806 C 280 618, 760 866, 1655 322"
          fill="none"
          stroke="url(#adm-spec-rim-2)"
          strokeWidth="3.5"
          filter="url(#adm-blur-rim)"
        />

        <path
          d="M 520 1090 C 820 740, 1140 690, 1660 280"
          fill="none"
          stroke="#020203"
          strokeWidth="250"
          filter="url(#adm-blur-wide)"
        />
        <path
          d="M 520 1090 C 820 740, 1140 690, 1660 280"
          fill="none"
          stroke="url(#adm-ribbon-body-1)"
          strokeWidth="170"
          strokeLinecap="round"
        />
        <path
          d="M 535 1062 C 835 715, 1152 664, 1660 256"
          fill="none"
          stroke="url(#adm-ribbon-sheen-2)"
          strokeWidth="42"
          filter="url(#adm-blur-mid)"
        />
        <path
          d="M 552 1020 C 852 674, 1168 625, 1658 218"
          fill="none"
          stroke="url(#adm-spec-rim-2)"
          strokeWidth="3"
          filter="url(#adm-blur-rim)"
        />

        <path
          d="M -140 130 C 310 -70, 960 110, 1680 820"
          fill="none"
          stroke="#010102"
          strokeWidth="320"
          filter="url(#adm-blur-wide)"
        />
        <path
          d="M -140 130 C 310 -70, 960 110, 1680 820"
          fill="none"
          stroke="url(#adm-ribbon-body-1)"
          strokeWidth="230"
          strokeLinecap="round"
        />
        <path
          d="M -125 186 C 325 -14, 975 166, 1690 874"
          fill="none"
          stroke="#030304"
          strokeWidth="38"
          filter="url(#adm-blur-mid)"
        />
        <path
          d="M -125 90 C 325 -108, 975 72, 1675 782"
          fill="none"
          stroke="url(#adm-ribbon-sheen-1)"
          strokeWidth="68"
          filter="url(#adm-blur-mid)"
        />
        <path
          d="M -110 38 C 340 -158, 995 22, 1670 732"
          fill="none"
          stroke="url(#adm-spec-rim-1)"
          strokeWidth="5"
          filter="url(#adm-blur-rim)"
        />
        <path
          d="M -110 37 C 340 -159, 995 21, 1670 731"
          fill="none"
          stroke="url(#adm-spec-rim-1)"
          strokeWidth="1.6"
        />

        <rect width="1600" height="1000" fill="url(#adm-vignette)" />
      </svg>
    </div>
  );
}
