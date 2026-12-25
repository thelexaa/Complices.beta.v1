export const words = (list: string) => new RegExp(`(?<!\\p{L})(${list})(?!\\p{L})`, 'iu');
// Content and interface in English are American. Same string as BRITISH in tools/check.py (studies repo, see tools/sync_check.py).
export const BRITISH = words('colour\\w*|favourit\\w*|centre[sd]?|organis(e|ed|es|er|ers|ing|ation|ations)|realis(e|ed|es|ing|ation)|behaviour\\w*|whilst|mums?|theatres?|neighbour\\w*|grey|travell(ed|ing|er|ers)|honour\\w*|favours?|metres?|jewellery|pyjamas|aeroplanes?');
// « vocês » (the group) is fine in pt-PT, « você » is not.
// Brazilian words, then spellings from before the 1990 orthographic agreement.
export const BRAZILIAN = words('pra|né|cadastro|cadastrar|banheiros?|geladeiras?|sorvetes?|pedágios?|café da manhã|equipes?|apert(a|e|em|ar)|cli(ca|que|quem|car)|planejar|ganhando|acç(ão|ões)|direcç(ão|ões)|recepç(ão|ões)|selecç(ão|ões)|óptim[oa]s?|actual|actualizar|act(ivo|iva|ivar)|exact[oa]s?|project[oa]s?|object[oa]s?|director|você|celular(es)?|telas?|compartilhar|salvar|salve|usuários?|times?|arquivos?|registros?|contatos?|fatos?|a gente|ônibus|trem|baixar|jogando|fazendo|estando|passando|tocando|escrevendo|esperando');
