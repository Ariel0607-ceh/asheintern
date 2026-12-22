import React, { createContext, useContext } from "react";
import Markdown from "react-markdown";
import { AttachmentPreview } from "./SopMedia.jsx";

const markdownElements = ["p", "strong", "em", "ul", "ol", "li", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "code", "pre", "a", "br", "hr"];
const MediaContext = createContext(null);
const heading = ({ children: text }) => <h4>{text}</h4>;

function SopLink({ href, children: text }) {
  const { files, path, demo } = useContext(MediaContext);
  const mediaId = href?.match(/^#sop-media-(\d+)$/)?.[1];
  if (mediaId) {
    const file = files.find(item => String(item.attachment_id) === mediaId);
    return file ? <span className="sop-inline-media">
      <AttachmentPreview key={file.attachment_id} file={file} path={path} demo={demo} />
      {demo ? <small>{file.filename}</small> : <a href={file.video_url || file.preview_url || `/api/${path}/${file.attachment_id}`} target="_blank" rel="noopener noreferrer">{file.filename}</a>}
    </span> : <small>Media unavailable</small>;
  }
  return href?.startsWith("https://") && !demo
    ? <a href={href} target="_blank" rel="noopener noreferrer">{text}</a>
    : <span>{text}</span>;
}

const markdownComponents = {
  h1: heading, h2: heading, h3: heading, h4: heading, h5: heading, h6: heading, a: SopLink,
};

export function SopContent({ children, demo = false, files = [], path }) {
  return <MediaContext.Provider value={{ files, path, demo }}>
    <div className="sop-content">
      <Markdown skipHtml allowedElements={markdownElements} components={markdownComponents}>{children || ""}</Markdown>
    </div>
  </MediaContext.Provider>;
}
