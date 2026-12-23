import { OPTIONS, SHELLS, type Shell } from './options.ts';

export { SHELLS, type Shell };

export function isShell(value: string): value is Shell {
  return (SHELLS as readonly string[]).includes(value);
}

function bash(name: string, id: string): string {
  const flags = OPTIONS.flatMap((option) => [`--${option.name}`, ...(option.negatable ? [`--no-${option.name}`] : [])]);
  const cases = OPTIONS.filter((option) => option.value).map((option) => {
    const names = [`--${option.name}`, ...(option.alias ? [`-${option.alias}`] : [])].join('|');
    // A template can also be a directory
    const directories = option.name === 'template' ? ' -d' : '';
    return `    ${names}) COMPREPLY=( $(compgen${directories} -W "${option.values?.join(' ') ?? ''}" -- "$cur") ); return ;;`;
  });
  return `_${id}() {
  local cur="\${COMP_WORDS[COMP_CWORD]}" prev="\${COMP_WORDS[COMP_CWORD-1]}"
  case "$prev" in
${cases.join('\n')}
  esac
  if [[ "$cur" == -* ]]; then
    COMPREPLY=( $(compgen -W "${flags.join(' ')}" -- "$cur") )
  else
    COMPREPLY=( $(compgen -d -- "$cur") )
  fi
}
complete -F _${id} ${name}
`;
}

function zsh(name: string, id: string): string {
  const describe = (text: string): string => text.replace(/[[\]:']/g, ' ');
  const lines = OPTIONS.flatMap((option) => {
    const value = option.value ? `:${option.value}:${option.values ? `(${option.values.join(' ')})` : ''}` : '';
    const description = `[${describe(option.description)}]`;
    return [
      `'--${option.name}${description}${value}'`,
      ...(option.alias ? [`'-${option.alias}${description}${value}'`] : []),
      ...(option.negatable ? [`'--no-${option.name}[Turn off ${option.name}]'`] : []),
    ];
  });
  return `#compdef ${name}
_${id}() {
  _arguments \\
${lines.map((line) => `    ${line} \\`).join('\n')}
    '1:project directory:_files -/'
}
if [ "$funcstack[1]" = "_${id}" ]; then
  _${id} "$@"
else
  compdef _${id} ${name}
fi
`;
}

function fish(name: string): string {
  const quote = (text: string): string => `'${text.replace(/'/g, "\\'")}'`;
  const lines = OPTIONS.flatMap((option) => {
    const alias = option.alias ? ` -s ${option.alias}` : '';
    const value = option.value ? ` -x${option.values ? ` -a ${quote(option.values.join(' '))}` : ''}` : '';
    return [
      `complete -c ${name} -l ${option.name}${alias}${value} -d ${quote(option.description)}`,
      ...(option.negatable ? [`complete -c ${name} -l no-${option.name} -d ${quote(`Turn off ${option.name}`)}`] : []),
    ];
  });
  return `${lines.join('\n')}\n`;
}

export function completionScript(shell: Shell, name = 'create-tsx-app'): string {
  const id = name.replace(/-/g, '_');
  if (shell === 'bash') return bash(name, id);
  if (shell === 'zsh') return zsh(name, id);
  return fish(name);
}
