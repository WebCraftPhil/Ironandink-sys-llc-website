import React from "react";
import Markdown from "react-markdown";

export function BlogMarkdown({ body }: { body: string }) {
  return (
    <div className="blog-prose mt-9">
      <Markdown skipHtml disallowedElements={["img"]} components={{ h1: ({ children }) => <h2>{children}</h2> }}>
        {body}
      </Markdown>
    </div>
  );
}
