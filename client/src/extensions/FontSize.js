import { Mark, mergeAttributes } from '@tiptap/react';

/** Sizes offered in the toolbar dropdown (in px). "Normal" removes the mark. */
export const FONT_SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 40, 48];

// Only plain CSS lengths are accepted, so a collaborator can't inject other CSS
// through the shared document.
const SIZE_PATTERN = /^\d+(\.\d+)?(px|rem|em|pt)$/;

function isValidSize(value) {
  return typeof value === 'string' && SIZE_PATTERN.test(value.trim());
}

/**
 * Inline "font size" mark. Stored in the Yjs document like bold/italic, so
 * sizes sync live between collaborators and show up in version previews.
 *
 * Must be added to every editor that renders the same document
 * (Editor.jsx and the preview in VersionHistory.jsx).
 */
const FontSize = Mark.create({
  name: 'fontSize',

  addAttributes() {
    return {
      size: {
        default: null,
        renderHTML: (attributes) =>
          isValidSize(attributes.size) ? { style: `font-size: ${attributes.size.trim()}` } : {},
      },
    };
  },

  parseHTML() {
    return [
      {
        style: 'font-size',
        getAttrs: (value) => (isValidSize(value) ? { size: value.trim() } : false),
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes), 0];
  },

  addCommands() {
    return {
      setFontSize:
        (size) =>
        ({ chain }) =>
          chain().setMark(this.name, { size }).run(),
      unsetFontSize:
        () =>
        ({ chain }) =>
          chain().unsetMark(this.name).run(),
    };
  },
});

export default FontSize;
