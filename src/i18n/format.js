/** fmt("Hello {name}", { name: "Ajay" }) -> "Hello Ajay". Unknown {words} are left as they are. */
export const fmt = (text = "", values = {}) => String(text).replace(/\{(\w+)\}/g, (m, k) => (values[k] ?? m));

/** "Read **more** here" -> ["Read ", <strong>more</strong>, " here"] using `strong` to render bold parts. */
export const richText = (text = "", strong) =>
  String(text)
    .split(/\*\*(.+?)\*\*/g)
    .map((part, i) => (i % 2 === 1 ? strong(part, i) : part));
