import { jsPDF } from 'jspdf';
import { plural } from './tokens';
import type { Room } from './types';

const PAGE = { width: 210, height: 297, margin: 16 };
const INK = '#16183a';
const MUTED = '#5c6080';
const PT_TO_MM = 0.3528;

interface TextStyle {
  size?: number;
  bold?: boolean;
  color?: string;
  width?: number;
  align?: 'left' | 'right';
}

/**
 * jsPDF's built-in fonts only cover Latin letters. Anything else (Tamil, Hindi, emoji) is drawn
 * by the browser onto a canvas and placed as a sharp image, so every name prints correctly.
 */
const isLatin = (text: string) => /^[\x20-\x7e\u00a0-\u00ff]*$/.test(text);

class Sheet {
  readonly doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  y = PAGE.margin;
  private ctx = document.createElement('canvas').getContext('2d')!;

  room(height: number) {
    if (this.y + height <= PAGE.height - PAGE.margin) return false;
    this.doc.addPage();
    this.y = PAGE.margin;
    return true;
  }

  private font(size: number, bold: boolean) {
    return `${bold ? 700 : 400} ${size}px Helvetica, Arial, "Nirmala UI", "Noto Sans Tamil", "Noto Sans", sans-serif`;
  }

  private measure(text: string, size: number, bold: boolean) {
    if (isLatin(text)) {
      this.doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size);
      return this.doc.getTextWidth(text);
    }
    this.ctx.font = this.font(100, bold);
    return (this.ctx.measureText(text).width / 100) * size * PT_TO_MM;
  }

  wrap(text: string, { size = 10, bold = false, width = 178 }: TextStyle): string[] {
    const clean = text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/\s+/g, ' ').trim();
    const lines: string[] = [];
    let line = '';
    for (const word of clean.split(' ')) {
      const longer = line ? `${line} ${word}` : word;
      if (this.measure(longer, size, bold) <= width) {
        line = longer;
        continue;
      }
      if (line) lines.push(line);
      line = '';
      for (const { segment } of new Intl.Segmenter().segment(word)) {
        if (line && this.measure(line + segment, size, bold) > width) {
          lines.push(line);
          line = '';
        }
        line += segment;
      }
    }
    return [...lines, line];
  }

  /** Draws text with its baseline at y and returns how many lines it took. */
  text(text: string, x: number, y: number, style: TextStyle = {}) {
    const { size = 10, bold = false, color = INK, align = 'left' } = style;
    const lines = this.wrap(text, style);
    lines.forEach((line, i) => this.line(line, x, y + i * size * 0.48, size, bold, color, align));
    return lines.length;
  }

  private line(text: string, x: number, y: number, size: number, bold: boolean, color: string, align: 'left' | 'right') {
    if (!text) return;
    if (isLatin(text)) {
      this.doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size).setTextColor(color);
      this.doc.text(text, x, y, { align });
      return;
    }
    const px = 96;
    const width = this.measure(text, size, bold);
    const mm = (size * PT_TO_MM) / px;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(width / mm) + 8;
    canvas.height = Math.ceil(px * 1.7);
    const ctx = canvas.getContext('2d')!;
    ctx.font = this.font(px, bold);
    ctx.fillStyle = color;
    ctx.fillText(text, 0, px * 1.15);
    this.doc.addImage(canvas.toDataURL('image/png'), 'PNG', align === 'right' ? x - width : x, y - px * 1.15 * mm, canvas.width * mm, canvas.height * mm);
  }

  rule(y: number, color = '#d9dceb') {
    this.doc.setDrawColor(color).setLineWidth(0.25).line(PAGE.margin, y, PAGE.width - PAGE.margin, y);
  }
}

export function buildResults(room: Room, date = new Date()) {
  const s = new Sheet();
  const left = PAGE.margin;
  const right = PAGE.width - PAGE.margin;

  s.text('Token Budget', left, s.y + 6, { size: 22, bold: true });
  s.y += 14;
  s.y += s.text(room.category, left, s.y, { size: 13 }) * 6.3;
  s.text(
    `${room.solo ? 'Solo game' : `${room.teamName}, code ${room.code}`}, ${plural(room.rounds, 'round')}, ${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`,
    left, s.y, { color: MUTED },
  );
  s.y += 12;

  const header = () => {
    const style = { size: 9, bold: true, color: MUTED };
    s.text('Rank', left + 2, s.y, style);
    s.text('Player', left + 18, s.y, style);
    s.text('Solved', 140, s.y, { ...style, align: 'right' });
    s.text('Tokens', 165, s.y, { ...style, align: 'right' });
    s.text('Questions', right - 2, s.y, { ...style, align: 'right' });
    s.rule(s.y + 2.5, INK);
    s.y += 9;
  };
  header();
  for (const p of room.players) {
    if (s.room(9)) {
      s.y += 4;
      header();
    }
    const bold = p.rank === 1 && p.solved > 0;
    if (bold) s.doc.setFillColor('#ffe48f').rect(left, s.y - 5.6, right - left, 8, 'F');
    s.text(String(p.rank), left + 2, s.y, { bold });
    s.text(p.name, left + 18, s.y, { bold, width: 85 });
    s.text(`${p.solved} of ${room.rounds}`, 140, s.y, { bold, align: 'right' });
    s.text(String(p.tokens), 165, s.y, { bold, align: 'right' });
    s.text(String(p.attempts), right - 2, s.y, { bold, align: 'right' });
    s.rule(s.y + 2.4);
    s.y += 8;
  }
  s.text('Most rounds solved wins. A tie goes to fewer tokens. Every question counts, right or wrong.', left, s.y + 1, { size: 8.5, color: MUTED });
  s.y += 14;

  s.room(40);
  s.text('Every round', left, s.y, { size: 14, bold: true });
  s.y += 8;
  for (const r of room.history) {
    const width = right - left - 10;
    s.room(s.wrap(r.question, { width }).length * 4.8 + 18);
    s.text(String(r.number), left, s.y, { bold: true });
    s.y += s.text(r.answer, left + 10, s.y, { width, bold: true }) * 4.8 + 0.8;
    s.y += s.text(r.question, left + 10, s.y, { width }) * 4.8 + 0.8;
    const best = r.best ? `Shortest: "${r.best.prompt}" by ${r.best.name}, ${plural(r.best.tokens, 'token')}` : 'Nobody solved it';
    s.y += s.text(best, left + 10, s.y, { width, size: 9, color: MUTED }) * 4.4 + 5;
  }

  const pages = s.doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    s.doc.setPage(i);
    s.text(`Page ${i} of ${pages}`, right, PAGE.height - 8, { size: 8, color: MUTED, align: 'right' });
  }
  return s.doc;
}

export function downloadResults(room: Room) {
  buildResults(room).save(`token-budget-${room.code}.pdf`);
}
