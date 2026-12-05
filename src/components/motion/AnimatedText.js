"use client";

import { Fragment } from "react";
import { motion, useReducedMotion } from "motion/react";

const EASE = [0.22, 1, 0.36, 1];

const CJK = /[぀-ヿ㐀-鿿＀-￯]/;
const HIRAGANA = /[ぁ-ゟ]/;
// punctuation that must not start a line (stays with the text before it)
const CLOSE = /[、。，．・：；？！」』）)］\]】〉》”’…!?,.:;%％]/;
// punctuation that must not end a line (stays with the text after it)
const OPEN = /[「『（(［\[【〈《“‘]/;
// longer runs without kana (e.g. 人材派遣会社) may break between any two characters, like normal Japanese text
const MAX_PHRASE = 6;

/** Latin text: words split on spaces; a word is highlighted when it is listed in `highlight`. */
function latinTokens(text, highlight) {
  const hl = new Set(highlight.map((w) => w.toLowerCase()));
  const words = text.split(" ");
  return words.map((w, i) => ({
    parts: [{ text: w, hl: hl.has(w.replace(/[.,!?]/g, "").toLowerCase()) }],
    space: i < words.length - 1,
  }));
}

/**
 * Japanese text has no spaces, so it is cut into short phrases: a run of kanji / katakana / latin
 * followed by its hiragana ending (ビジネスを | 成長させる、| 私達と | 一緒に。). Punctuation stays
 * attached so no line starts with 。or ends with「. `highlight` lists phrases as they appear in the text.
 */
function cjkTokens(text, highlight) {
  const chars = Array.from(text);
  const marked = new Array(chars.length).fill(false);
  for (const phrase of highlight) {
    if (!phrase) continue;
    const p = Array.from(phrase);
    for (let i = 0; i + p.length <= chars.length; i++) {
      if (p.every((c, j) => chars[i + j] === c)) marked.fill(true, i, i + p.length);
    }
  }

  const tokens = [];
  let cur = [];
  let pendingOpen = [];
  let inKanaTail = false;
  let closed = false;
  const flush = (space = false) => {
    if (cur.length) tokens.push({ chars: cur, space });
    else if (space && tokens.length) tokens[tokens.length - 1].space = true;
    cur = [];
    inKanaTail = false;
    closed = false;
  };

  chars.forEach((ch, i) => {
    const c = { ch, hl: marked[i] };
    if (/\s/.test(ch)) return flush(true);
    if (CLOSE.test(ch)) {
      if (cur.length) cur.push(c);
      else if (tokens.length) tokens[tokens.length - 1].chars.push(c);
      else cur.push(c);
      closed = true;
      return;
    }
    if (OPEN.test(ch)) {
      flush();
      pendingOpen.push(c);
      return;
    }
    const kana = HIRAGANA.test(ch);
    if (closed || (!kana && inKanaTail)) flush();
    if (pendingOpen.length) {
      cur.push(...pendingOpen);
      pendingOpen = [];
    }
    cur.push(c);
    if (kana) inKanaTail = true;
  });
  if (pendingOpen.length) cur.push(...pendingOpen);
  flush();

  // split long phrases into single characters (keeping punctuation with its neighbour)
  const out = [];
  for (const t of tokens) {
    if (t.chars.length <= MAX_PHRASE) {
      out.push(t);
      continue;
    }
    const pieces = [];
    for (const c of t.chars) {
      const last = pieces[pieces.length - 1];
      if (last && (CLOSE.test(c.ch) || OPEN.test(last[last.length - 1].ch))) last.push(c);
      else pieces.push([c]);
    }
    pieces.forEach((p, i) => out.push({ chars: p, space: i === pieces.length - 1 ? t.space : false }));
  }

  // group neighbouring characters with the same highlight state
  return out.map((t) => ({
    space: t.space,
    parts: t.chars.reduce((parts, c) => {
      const last = parts[parts.length - 1];
      if (last && last.hl === c.hl) last.text += c.ch;
      else parts.push({ text: c.ch, hl: c.hl });
      return parts;
    }, []),
  }));
}

/**
 * Headline that rises in word by word (phrase by phrase for Japanese).
 * `text` is a string; words listed in `highlight` get the brand gradient (italic for latin text).
 */
export default function AnimatedText({ text, highlight = [], as = "h1", className = "", delay = 0, onView = false }) {
  const reduce = useReducedMotion();
  const Tag = motion[as] ?? motion.h1;
  const cjk = CJK.test(text);
  const tokens = cjk ? cjkTokens(text, highlight) : latinTokens(text, highlight);

  const container = {
    hidden: {},
    show: { transition: { staggerChildren: cjk ? 0.045 : 0.07, delayChildren: delay } },
  };
  const word = {
    hidden: { y: "110%", opacity: 0, rotate: 4 },
    show: { y: "0%", opacity: 1, rotate: 0, transition: { duration: 0.9, ease: EASE } },
  };

  const trigger = onView
    ? { whileInView: "show", viewport: { once: true, amount: 0.4 } }
    : { animate: "show" };

  return (
    <Tag className={className} initial={reduce ? false : "hidden"} variants={container} {...trigger} aria-label={text}>
      {tokens.map((t, i) => (
        <Fragment key={i}>
        <span className="inline-block overflow-hidden pb-[0.12em] align-bottom" aria-hidden="true">
          {cjk ? (
            <motion.span variants={word} className="inline-block">
              {t.parts.map((p, j) => (
                <span key={j} className={p.hl ? "text-gradient-brand" : undefined}>
                  {p.text}
                </span>
              ))}
            </motion.span>
          ) : (
            <motion.span
              variants={word}
              className={`inline-block ${t.parts[0].hl ? "italic text-gradient-brand pr-[0.06em]" : ""}`}
            >
              {t.parts[0].text}
            </motion.span>
          )}
        </span>
        {/* the space goes between the word boxes: a space at the end of an inline-block is dropped by the browser */}
        {t.space && i < tokens.length - 1 && " "}
        </Fragment>
      ))}
    </Tag>
  );
}
