export const words = (list: string) => new RegExp(`(?<!\\p{L})(${list})(?!\\p{L})`, 'iu');
// « vocês » (the group) is fine in pt-PT, « você » is not.
// Brazilian words, then spellings from before the 1990 orthographic agreement.
export const BRAZILIAN = words('pra|né|cadastro|cadastrar|banheiros?|geladeiras?|sorvetes?|pedágios?|café da manhã|equipes?|apert(a|e|em|ar)|cli(ca|que|quem|car)|planejar|ganhando|acç(ão|ões)|direcç(ão|ões)|recepç(ão|ões)|selecç(ão|ões)|óptim[oa]s?|actual|actualizar|act(ivo|iva|ivar)|exact[oa]s?|project[oa]s?|object[oa]s?|director|você|celular(es)?|telas?|compartilhar|salvar|salve|usuários?|times?|arquivos?|registros?|contatos?|fatos?|a gente|ônibus|trem|baixar|jogando|fazendo|estando|passando|tocando|escrevendo|esperando');
