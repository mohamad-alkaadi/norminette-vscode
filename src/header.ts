// 42 "stdheader" generation, mirroring the vim plugin's layout (80 columns).
const LENGTH = 80;
const MARGIN = 5;
const ASCII = [
  '        :::      ::::::::',
  '      :+:      :+:    :+:',
  '    +:+ +:+         +:+  ',
  '  +#+  +:+       +#+     ',
  '+#+#+#+#+#+   +#+        ',
  '     #+#    #+#          ',
  '    ###   ########.fr    ',
];

export const HEADER_LINES = 11;

function textLine(left: string, right: string): string {
  const width = LENGTH - MARGIN * 2 - right.length;
  const l = left.slice(0, width);
  return '/*' + ' '.repeat(MARGIN - 2) + l + ' '.repeat(width - l.length) + right + ' '.repeat(MARGIN - 2) + '*/';
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function formatDate(d: Date): string {
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export interface HeaderInfo {
  filename: string;
  user: string;
  email: string;
  created?: string;
  now?: Date;
}

export function buildHeader(info: HeaderInfo): string[] {
  const now = formatDate(info.now ?? new Date());
  const created = info.created ?? now;
  const border = '/* ' + '*'.repeat(LENGTH - 6) + ' */';
  return [
    border,
    textLine('', ''),
    textLine('', ASCII[0]),
    textLine(info.filename, ASCII[1]),
    textLine('', ASCII[2]),
    textLine(`By: ${info.user} <${info.email}>`, ASCII[3]),
    textLine('', ASCII[4]),
    textLine(`Created: ${created} by ${info.user}`, ASCII[5]),
    textLine(`Updated: ${now} by ${info.user}`, ASCII[6]),
    textLine('', ''),
    border,
  ];
}

export function hasHeader(lines: string[]): boolean {
  return (
    lines.length >= HEADER_LINES &&
    /^\/\* \*{74} \*\/$/.test(lines[0]) &&
    /^\/\* \*{74} \*\/$/.test(lines[10]) &&
    lines[2].includes(':::      ::::::::') &&
    lines[3].startsWith('/*   ')
  );
}

// Returns the new text for header lines 4 (filename) and 9 (updated), keeping the rest.
export function refreshHeader(lines: string[], filename: string, user: string, now?: Date): { filenameLine: string; updatedLine: string } {
  return {
    filenameLine: textLine(filename, ASCII[1]),
    updatedLine: textLine(`Updated: ${formatDate(now ?? new Date())} by ${user}`, ASCII[6]),
  };
}
