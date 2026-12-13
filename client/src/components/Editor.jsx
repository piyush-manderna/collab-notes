import { useEffect } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCursor from '@tiptap/extension-collaboration-cursor';
import Toolbar from './Toolbar.jsx';
import FontSize from '../extensions/FontSize.js';

/**
 * Collaborative Tiptap editor backed by a shared Y.Doc and Hocuspocus awareness.
 * Disables StarterKit's built-in history because Yjs Collaboration manages
 * conflict-free undo/redo, and displays live remote cursors via CollaborationCursor.
 */
export default function Editor({ ydoc, provider, currentUser, editable = true }) {
  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({
          // Must be disabled when using @tiptap/extension-collaboration
          history: false,
        }),
        FontSize,
        Collaboration.configure({
          document: ydoc,
        }),
        CollaborationCursor.configure({
          provider,
          user: {
            id: currentUser.id,
            name: currentUser.name,
            color: currentUser.color,
          },
        }),
      ],
      editable,
    },
    [ydoc, provider]
  );

  // Keep editable state synchronized if user role changes without remounting.
  useEffect(() => {
    if (editor && editor.isEditable !== editable) {
      editor.setEditable(editable);
    }
  }, [editor, editable]);

  // Keep awareness user details in sync if the user profile updates.
  useEffect(() => {
    if (editor && currentUser?.name) {
      editor.commands.updateUser({
        id: currentUser.id,
        name: currentUser.name,
        color: currentUser.color,
      });
    }
  }, [editor, currentUser]);

  return (
    <div className="editor-surface">
      <Toolbar editor={editor} editable={editable} />
      <div className="editor-paper">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
