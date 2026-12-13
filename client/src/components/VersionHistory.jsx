import { useEffect, useMemo, useState } from 'react';
import * as Y from 'yjs';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Collaboration from '@tiptap/extension-collaboration';
import {
  fetchVersionDetail,
  fetchVersions,
  restoreVersion,
} from '../api/notes.js';
import { getApiErrorMessage } from '../api/http.js';
import FontSize from '../extensions/FontSize.js';

function base64ToUint8Array(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Renders a read-only Tiptap preview of a historical Yjs snapshot.
 */
function VersionPreviewEditor({ base64State }) {
  const previewDoc = useMemo(() => {
    const doc = new Y.Doc();
    if (base64State) {
      Y.applyUpdate(doc, base64ToUint8Array(base64State));
    }
    return doc;
  }, [base64State]);

  useEffect(() => {
    return () => {
      previewDoc.destroy();
    };
  }, [previewDoc]);

  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({
          history: false,
        }),
        FontSize,
        Collaboration.configure({
          document: previewDoc,
        }),
      ],
      editable: false,
    },
    [previewDoc]
  );

  return (
    <div className="version-preview-paper">
      <EditorContent editor={editor} />
    </div>
  );
}

/**
 * Side panel displaying saved snapshots (time + author), read-only content
 * preview, and an owner-only Restore button that creates a safety backup first.
 */
export default function VersionHistory({
  noteId,
  isOwner,
  isOpen,
  refreshKey,
  onClose,
  onSaveNow,
  savingSnapshot,
}) {
  const [versions, setVersions] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;

    let active = true;
    setLoadingList(true);
    setError('');

    async function loadList() {
      try {
        const data = await fetchVersions(noteId);
        if (active) {
          const list = data.versions || [];
          setVersions(list);
          if (list.length > 0 && !list.some((v) => v.id === selectedId)) {
            setSelectedId(list[0].id);
          }
        }
      } catch (err) {
        if (active) {
          setError(getApiErrorMessage(err, 'Failed to load version history'));
        }
      } finally {
        if (active) {
          setLoadingList(false);
        }
      }
    }

    loadList();
    return () => {
      active = false;
    };
  }, [isOpen, noteId, refreshKey]);

  useEffect(() => {
    if (!isOpen || !selectedId) {
      setSelectedDetail(null);
      return undefined;
    }

    let active = true;
    setLoadingPreview(true);
    setError('');

    async function loadPreview() {
      try {
        const data = await fetchVersionDetail(noteId, selectedId);
        if (active) {
          setSelectedDetail(data.version);
        }
      } catch (err) {
        if (active) {
          setError(getApiErrorMessage(err, 'Failed to load version preview'));
        }
      } finally {
        if (active) {
          setLoadingPreview(false);
        }
      }
    }

    loadPreview();
    return () => {
      active = false;
    };
  }, [isOpen, noteId, selectedId]);

  if (!isOpen) {
    return null;
  }

  async function handleRestore() {
    if (!selectedDetail || !isOwner) return;

    const confirmed = window.confirm(
      `Restore version from ${new Date(selectedDetail.created_at).toLocaleString()}? ` +
        'Your current document will be saved as a "Before restore" snapshot first.'
    );
    if (!confirmed) return;

    setRestoring(true);
    setError('');
    setNotice('');

    try {
      await restoreVersion(noteId, selectedDetail.id);
      const data = await fetchVersions(noteId);
      setVersions(data.versions || []);
      setNotice('Version restored. A "Before restore" backup was saved.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to restore version'));
    } finally {
      setRestoring(false);
    }
  }

  return (
    <aside className="version-panel" aria-label="Version history">
      <div className="version-panel-header">
        <div>
          <h2 className="version-panel-title">Version history</h2>
          <p className="version-panel-subtitle">
            Auto-saved every 5 minutes while editing
          </p>
        </div>

        <div className="version-panel-header-actions">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onSaveNow}
            disabled={savingSnapshot}
          >
            {savingSnapshot ? 'Saving...' : 'Save version'}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-label="Close version history"
            onClick={onClose}
          >
            &times;
          </button>
        </div>
      </div>

      {error && (
        <div className="alert-error" role="alert">
          {error}
        </div>
      )}

      {notice && (
        <div className="alert-success" role="status">
          {notice}
        </div>
      )}

      <div className="version-panel-body">
        <div className="version-list-column">
          {loadingList ? (
            <p className="muted">Loading snapshots...</p>
          ) : versions.length === 0 ? (
            <p className="muted">
              No snapshots saved yet. Click &ldquo;Save version&rdquo; to create one.
            </p>
          ) : (
            <ul className="version-list">
              {versions.map((v) => {
                const isSelected = v.id === selectedId;
                return (
                  <li key={v.id}>
                    <button
                      type="button"
                      className={`version-item-btn ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => {
                        setNotice('');
                        setSelectedId(v.id);
                      }}
                    >
                      <div className="version-item-top">
                        <time className="version-item-time" dateTime={v.created_at}>
                          {new Date(v.created_at).toLocaleString()}
                        </time>
                        {v.label && (
                          <span className="version-label-badge">{v.label}</span>
                        )}
                      </div>
                      <span className="version-item-author">
                        By {v.author_name}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="version-preview-column">
          {loadingPreview ? (
            <p className="muted">Loading preview...</p>
          ) : selectedDetail ? (
            <>
              <div className="version-preview-bar">
                <div className="version-preview-meta">
                  <strong>{new Date(selectedDetail.created_at).toLocaleString()}</strong>
                  <span className="muted">
                    Saved by {selectedDetail.author_name}
                    {selectedDetail.label ? ` · ${selectedDetail.label}` : ''}
                  </span>
                </div>

                {isOwner && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={handleRestore}
                    disabled={restoring}
                  >
                    {restoring ? 'Restoring...' : 'Restore'}
                  </button>
                )}
              </div>

              <VersionPreviewEditor
                key={selectedDetail.id}
                base64State={selectedDetail.ydoc_state_base64}
              />
            </>
          ) : (
            <p className="muted">Select a snapshot to preview its contents.</p>
          )}
        </div>
      </div>
    </aside>
  );
}
