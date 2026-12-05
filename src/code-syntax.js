const keywords = new Set(
  'as async await begin break case catch class const continue create def delete do elif else elseif end enum except export extends false finally fn for from function func if import in interface into is join let loop match module mut new nil none null or order package pass print private public raise range require return select self static struct switch then this throw true try type union use val var when where while with yield'.split(
    ' '
  )
);
const lexical =
  /("""[\s\S]*?"""|'''[\s\S]*?'''|"[^"\n]*(?:\\.[^"\n]*)*"|'[^'\n]*(?:\\.[^'\n]*)*'|`[^`]*`)|(<!--[^]*?-->|\/\*[^]*?\*\/|\/\/[^\n]*|#[^\n]*|--[^\n]*)|(<\/?[a-z][\w-]*)|(\b\d+(?:\.\d+)?\b)|([a-zA-Z_$][\w$]*)|([{}()[\];:+*=!?<>])/gi;

export function highlightCode(source) {
  const kinds = [];
  for (const token of source.matchAll(lexical)) {
    const kind = token[1]
      ? 'string'
      : token[2]
        ? 'comment'
        : token[3]
          ? 'tag'
          : token[4]
            ? 'number'
            : token[5]
              ? keywords.has(token[5].toLowerCase())
                ? 'keyword'
                : null
              : 'symbol';
    if (kind) {
      const start = [...source.slice(0, token.index)].length;
      for (let i = 0; i < [...token[0]].length; i++) kinds[start + i] = kind;
    }
  }
  return kinds;
}
