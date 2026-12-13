import { useEffect, useState } from 'react';

const CURSOR_PALETTE = [
  '#1d6fd1', // Blue
  '#237a4b', // Green
  '#8a3fc9', // Purple
  '#c2410c', // Burnt orange
  '#be185d', // Raspberry
  '#0f766e', // Teal
  '#4338ca', // Indigo
  '#a16207', // Mustard
  '#0e7490', // Cyan
  '#9d174d', // Wine
  '#15803d', // Forest
  '#7e22ce', // Violet
];

/**
 * Derives a consistent, high-contrast cursor and avatar color from a user's id.
 */
export function getUserColor(userId) {
  const numericId = Number(userId);
  if (Number.isFinite(numericId)) {
    return CURSOR_PALETTE[Math.abs(Math.trunc(numericId)) % CURSOR_PALETTE.length];
  }

  const str = String(userId || '0');
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return CURSOR_PALETTE[Math.abs(hash) % CURSOR_PALETTE.length];
}

function getInitials(name) {
  const parts = String(name || '?')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Displays colored avatars/pills for all collaborators currently connected
 * to the note's Yjs Awareness instance.
 */
export default function PresenceBar({ provider }) {
  const [onlineUsers, setOnlineUsers] = useState([]);

  useEffect(() => {
    const awareness = provider?.awareness;
    if (!awareness) {
      setOnlineUsers([]);
      return undefined;
    }

    function syncAwareness() {
      const localClientId = awareness.clientID;
      const participants = [];

      awareness.getStates().forEach((state, clientId) => {
        if (!state?.user?.name) return;
        participants.push({
          clientId,
          id: state.user.id,
          name: state.user.name,
          color: state.user.color || getUserColor(state.user.id ?? clientId),
          isSelf: clientId === localClientId,
        });
      });

      // Keep local user first, then sort others alphabetically for stable rendering
      participants.sort((a, b) => {
        if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

      setOnlineUsers(participants);
    }

    syncAwareness();
    awareness.on('change', syncAwareness);

    return () => {
      awareness.off('change', syncAwareness);
    };
  }, [provider]);

  if (onlineUsers.length === 0) {
    return null;
  }

  return (
    <div className="presence-bar" aria-label="Online collaborators">
      <div className="presence-avatars">
        {onlineUsers.map((person) => (
          <div
            key={person.clientId}
            className={`presence-chip ${person.isSelf ? 'is-self' : ''}`}
            title={person.isSelf ? `${person.name} (you)` : person.name}
          >
            <span
              className="presence-avatar"
              style={{ backgroundColor: person.color }}
              aria-hidden="true"
            >
              {getInitials(person.name)}
            </span>
            <span className="presence-name">
              {person.name}
              {person.isSelf ? ' (you)' : ''}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
