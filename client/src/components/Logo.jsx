/**
 * CollabNotes logo: a red "C" ring with a green pin dot on a paper tile.
 * Use anywhere: <Logo size={32} />. Pass `title` to make it a labelled image.
 */
export default function Logo({ size = 32, className = '', title }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : 'true'}
      focusable="false"
      style={{ display: 'inline-block', flex: 'none', verticalAlign: 'middle' }}
    >
      <rect x="3" y="3" width="114" height="114" rx="26" fill="#fffbd0" stroke="#5c3d2a" strokeWidth="5" />
      <path
        d="M78 34A32 32 0 1 0 78 86"
        fill="none"
        stroke="#c9372a"
        strokeWidth="14"
        strokeLinecap="round"
      />
      <circle cx="84" cy="32" r="9" fill="#2e8b57" />
      <circle cx="81" cy="29" r="2.6" fill="#ffffff" />
    </svg>
  );
}
