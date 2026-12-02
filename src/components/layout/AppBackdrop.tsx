/**
 * Fixed, non-interactive background for the Super Admin and Gym Admin apps:
 * soft green gradient circles drifting around the page edges.
 */
export function AppBackdrop() {
  const orb = (rgba: string) => ({
    backgroundImage: `radial-gradient(circle at center, ${rgba} 0%, transparent 66%)`,
  });

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      {/* top-right */}
      <div className="app-orb app-orb-1 w-[720px] h-[720px] -top-[320px] -right-[220px]" style={orb('rgba(47,174,104,0.34)')} />
      {/* bottom-right */}
      <div className="app-orb app-orb-2 w-[620px] h-[620px] -bottom-[300px] -right-[180px]" style={orb('rgba(74,222,128,0.28)')} />
      {/* bottom-left, near the content start */}
      <div className="app-orb app-orb-3 w-[580px] h-[580px] -bottom-[300px] left-[10%]" style={orb('rgba(31,137,84,0.26)')} />
      {/* mid-right edge */}
      <div className="app-orb app-orb-4 w-[440px] h-[440px] top-[34%] -right-[220px]" style={orb('rgba(163,230,53,0.20)')} />
      {/* top-left, behind the page title */}
      <div className="app-orb app-orb-5 w-[520px] h-[520px] -top-[300px] left-[18%]" style={orb('rgba(47,174,104,0.20)')} />
    </div>
  );
}
