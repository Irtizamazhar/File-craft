// Minimal types for nspell 2.x (MIT), used by the Spell Checker (components/new-tools/spell-checker).
declare module 'nspell'{
  export interface NSpell{
    correct(word:string):boolean;
    suggest(word:string):string[];
    add(word:string,model?:string):NSpell;
    remove(word:string):NSpell;
    personal(dic:string):NSpell;
  }
  function nspell(aff:string,dic?:string):NSpell;
  export default nspell;
}
