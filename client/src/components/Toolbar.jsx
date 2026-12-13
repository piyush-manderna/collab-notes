import { FONT_SIZES } from '../extensions/FontSize.js';

/**
 * Rich-text formatting toolbar bound to a Tiptap Editor instance.
 * Disabled automatically when the user only has viewer (read-only) access.
 */
export default function Toolbar({ editor, editable = true }) {
  if (!editor) {
    return null;
  }

  const disabled = !editable;
  const currentSize = editor.getAttributes('fontSize').size || '';

  const buttons = [
    {
      label: 'B',
      title: 'Bold',
      active: editor.isActive('bold'),
      onClick: () => editor.chain().focus().toggleBold().run(),
      className: 'toolbar-bold',
    },
    {
      label: 'I',
      title: 'Italic',
      active: editor.isActive('italic'),
      onClick: () => editor.chain().focus().toggleItalic().run(),
      className: 'toolbar-italic',
    },
    {
      label: 'S',
      title: 'Strikethrough',
      active: editor.isActive('strike'),
      onClick: () => editor.chain().focus().toggleStrike().run(),
      className: 'toolbar-strike',
    },
    {
      label: '</>',
      title: 'Inline code',
      active: editor.isActive('code'),
      onClick: () => editor.chain().focus().toggleCode().run(),
    },
  ];

  const blocks = [
    {
      label: '• List',
      title: 'Bullet list',
      active: editor.isActive('bulletList'),
      onClick: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      label: '1. List',
      title: 'Ordered list',
      active: editor.isActive('orderedList'),
      onClick: () => editor.chain().focus().toggleOrderedList().run(),
    },
    {
      label: 'Quote',
      title: 'Blockquote',
      active: editor.isActive('blockquote'),
      onClick: () => editor.chain().focus().toggleBlockquote().run(),
    },
    {
      label: 'Code Block',
      title: 'Code block',
      active: editor.isActive('codeBlock'),
      onClick: () => editor.chain().focus().toggleCodeBlock().run(),
    },
  ];

  return (
    <div className="editor-toolbar" role="toolbar" aria-label="Formatting options">
      <div className="toolbar-group">
        {buttons.map((btn) => (
          <button
            key={btn.title}
            type="button"
            title={btn.title}
            aria-label={btn.title}
            aria-pressed={btn.active}
            disabled={disabled}
            onClick={btn.onClick}
            className={`toolbar-btn ${btn.active ? 'is-active' : ''} ${btn.className || ''}`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      <span className="toolbar-divider" aria-hidden="true" />

      <div className="toolbar-group">
        <label htmlFor="toolbar-font-size" className="visually-hidden">
          Text size
        </label>
        <select
          id="toolbar-font-size"
          className="toolbar-select"
          title="Text size"
          value={currentSize}
          disabled={disabled}
          onChange={(e) => {
            const size = e.target.value;
            if (size) {
              editor.chain().focus().setFontSize(size).run();
            } else {
              editor.chain().focus().unsetFontSize().run();
            }
          }}
        >
          <option value="">Normal</option>
          {FONT_SIZES.map((px) => (
            <option key={px} value={`${px}px`}>
              {px}
            </option>
          ))}
        </select>
      </div>

      <span className="toolbar-divider" aria-hidden="true" />

      <div className="toolbar-group">
        {blocks.map((btn) => (
          <button
            key={btn.title}
            type="button"
            title={btn.title}
            aria-label={btn.title}
            aria-pressed={btn.active}
            disabled={disabled}
            onClick={btn.onClick}
            className={`toolbar-btn ${btn.active ? 'is-active' : ''}`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      <span className="toolbar-divider" aria-hidden="true" />

      <div className="toolbar-group">
        <button
          type="button"
          title="Undo"
          aria-label="Undo"
          disabled={disabled || !editor.can().undo()}
          onClick={() => editor.chain().focus().undo().run()}
          className="toolbar-btn"
        >
          Undo
        </button>
        <button
          type="button"
          title="Redo"
          aria-label="Redo"
          disabled={disabled || !editor.can().redo()}
          onClick={() => editor.chain().focus().redo().run()}
          className="toolbar-btn"
        >
          Redo
        </button>
      </div>
    </div>
  );
}
