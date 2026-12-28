export type Tool = 'Claude Code' | 'Codex' | 'Cursor' | 'Gemini' | 'Several tools';

/** What a file is used for. This decides how it is read and what can be cleaned. */
export type FileType = 'settings' | 'servers' | 'state' | 'rules' | 'toml' | 'policy' | 'instructions' | 'chat';

export interface KnownFile {
  tool: Tool;
  type: FileType;
}

export interface Secret {
  /** Short id, for example `github-token`. */
  id: string;
  /** Name for people, for example `GitHub token`. */
  name: string;
  /** A safe form to show. It never holds a whole secret. */
  masked: string;
  /** Page where this kind of key can be replaced, when there is one. */
  replaceAt?: string;
  /** Position of the secret in the text. */
  start: number;
  end: number;
}

/** `remove`: delete the saved command. `variable`: use a variable instead. `hide`: write [removed] over it. */
export type Fix = 'remove' | 'variable' | 'hide';

export interface Finding {
  tool: Tool;
  type: FileType;
  id: string;
  name: string;
  masked: string;
  replaceAt?: string;
  /** Line in the file, counted from 1. */
  line: number;
  /** How the tool can clean it. Missing when it has to be done by hand. */
  fix?: Fix;
}

export interface CleanOptions {
  /** Delete saved commands that hold a secret. */
  commands?: boolean;
  /** Replace secrets in tool server settings with a variable. */
  servers?: boolean;
  /** Write [removed] over secrets in saved chats. */
  chats?: boolean;
}

export interface CleanResult {
  text: string;
  fixed: Finding[];
  /** Names of the environment variables that the cleaned file now needs. */
  variables: string[];
}
