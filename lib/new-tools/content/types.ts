/**
 * Page content for one new tool (server-only: imported by app/<slug>/page.tsx through NewToolPage, never by client code).
 * Text is plain strings; [label](/path) inside a paragraph, step, list item or answer becomes an internal link.
 */
export type ToolSection={heading:string;paragraphs?:string[];listHeading?:string;list?:string[]};
export type ToolContent={
  /** <title> without the " | Editgoo" suffix that the root layout adds. Unique, under ~60 characters. */
  title:string;
  /** Meta description, unique, about 140-160 characters. */
  metaDescription:string;
  /** Visible H1. Usually the tool name. */
  h1:string;
  /** schema.org applicationCategory, e.g. UtilitiesApplication, MultimediaApplication, DesignApplication. */
  applicationCategory:string;
  /** Short feature list for the WebApplication structured data. */
  features:string[];
  /** Opening paragraphs of the guide under the tool. */
  intro:string[];
  /** Heading for the how-to list, e.g. "How to convert binary to text". */
  howToHeading:string;
  steps:string[];
  /** Further guide sections (tips, limits, privacy). */
  sections:ToolSection[];
  faqs:[string,string][];
  /** Slugs of related tools (new or existing directory tools). 3 recommended. */
  related:string[];
  /** Short notes for the side panel next to the guide. */
  aside:string[];
};
