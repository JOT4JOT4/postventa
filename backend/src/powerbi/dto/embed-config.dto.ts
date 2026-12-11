export class EmbedConfigDto {
  id!: string;
  embedUrl!: string;
  embedToken!: string;
  tokenType!: 'Embed';
  expiration!: string;
}
