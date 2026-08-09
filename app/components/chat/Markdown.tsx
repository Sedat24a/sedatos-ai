import { memo, useMemo } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import type { BundledLanguage } from 'shiki';
import { createScopedLogger } from '~/utils/logger';
import { rehypePlugins, remarkPlugins, allowedHTMLElements } from '~/utils/markdown';
import { Artifact, openArtifactInWorkbench } from './Artifact';
import { CodeBlock } from './CodeBlock';
import type { Message } from 'ai';
import styles from './Markdown.module.scss';
import ThoughtBox from './ThoughtBox';
import type { ProviderInfo } from '~/types/model';

const logger = createScopedLogger('MarkdownComponent');

interface MarkdownProps {
  children: string;
  html?: boolean;
  limitedMarkdown?: boolean;
  append?: (message: Message) => void;
  chatMode?: 'discuss' | 'build';
  setChatMode?: (mode: 'discuss' | 'build') => void;
  model?: string;
  provider?: ProviderInfo;
}

export const Markdown = memo(
  ({ children, html = false, limitedMarkdown = false, append, setChatMode, model, provider }: MarkdownProps) => {
    logger.trace('Render');

    const divHandlers = useMemo(() => ({
      '__boltArtifact__': ({ node }: any) => {
        const messageId = node?.properties.dataMessageId as string;
        const artifactId = node?.properties.dataArtifactId as string;

        if (!messageId) {
          logger.error(`Invalid message id ${messageId}`);
        }

        if (!artifactId) {
          logger.error(`Invalid artifact id ${artifactId}`);
        }

        return <Artifact messageId={messageId} artifactId={artifactId} />;
      },
      '__boltSelectedElement__': ({ node }: any) => {
        const messageId = node?.properties.dataMessageId as string;
        const elementDataAttr = node?.properties.dataElement as string;

        // Parse the element data if it exists
        let elementData: any = null;

        if (elementDataAttr) {
          try {
            elementData = JSON.parse(elementDataAttr);
          } catch {
            logger.error(`Invalid element data ${elementDataAttr}`);
          }
        }

        return <SelectedElement messageId={messageId} elementData={elementData} />;
      },
    }), []);

    const components = useMemo(() => {
      return {
        div: ({ className, children, node, ...props }) => {
          const handlerKey = Object.keys(divHandlers).find((key) =>
            className?.includes(key)
          );
          if (handlerKey) {
            return divHandlers[handlerKey]({ node, children, className, ...props });
          }

          return <div className={className} {...props}>{children}</div>;
        },
      };
    }, [divHandlers]);

    if (className?.includes('__boltArtifact__')) {
      const messageId = node?.properties.dataMessageId as string;
      const artifactId = node?.properties.dataArtifactId as string;

      if (!messageId) {
        logger.error(`Invalid message id ${messageId}`);
      }

      if (!artifactId) {
        logger.error(`Invalid artifact id ${artifactId}`);
      }

      return <Artifact messageId={messageId} artifactId={artifactId} />;
    }

    if (className?.includes('__boltSelectedElement__')) {
      const messageId = node?.properties.dataMessageId as string;
      const elementDataAttr = node?.properties.dataElement as string;

      // Parse the element data if it exists
      let elementData: any = null;

      if (elementDataAttr) {
              try {
                elementData = JSON.parse(elementDataAttr);
              } catch (e) {
                console.error('Failed to parse element data:', e);
              }
            }

            if (!messageId) {
              logger.error(`Invalid message id ${messageId}`);
            }

            return (
              <div className="bg-bolt-elements-background-depth-3 border border-bolt-elements-borderColor rounded-lg p-3 my-2">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-mono bg-bolt-elements-background-depth-2 px-2 py-1 rounded text-bolt-elements-textTer">
                    {elementData?.tagName}
                  </span>
                  {elementData?.className && (
                    <span className="text-xs text-bolt-elements-textSecondary">.{elementData.className}</span>
                  )}
                </div>
                <code className="block text-sm !text-bolt-elements-textSecondary !bg-bolt-elements-background-depth-2 border border-bolt-elements-borderColor p-2 rounded">
                  {elementData?.displayText}
                </code>
              </div>
            );
          }

          if (className?.includes('__boltThought__')) {
            return <ThoughtBox title="Thought process">{children}</ThoughtBox>;
          }

          if (className?.includes('__boltQuickAction__') || dataProps?.dataBoltQuickAction) {
            return <div className="flex items-center gap-2 flex-wrap mt-3.5">{children}</div>;
          }

          return (
            <div className={className} {...props}>
              {children}
            </div>
          );
        },
        pre: (props) => {
          const { children, node, ...rest } = props;
          const firstChild = node?.children?.[0];
          const isTextCodeBlock =
            firstChild?.type === 'element' &&
            firstChild.tagName === 'code' &&
            firstChild.children?.[0]?.type === 'text';

          if (!isTextCodeBlock) {
            return <pre {...rest}>{children}</pre>;
          }

          const { className, ...codeProps } = firstChild.properties;
          const [, language = 'plaintext'] =
            /language-(\w+)/.exec(String(className) || '') ?? [];

          return (
            <CodeBlock
              code={firstChild.children[0].value}
              language={language as BundledLanguage}
              {...codeProps}
            />
          );
        },
        button: ({ node, children, ...props }) => {
          const dataProps = node?.properties as Record<string, unknown>;
          const isQuickAction =
            dataProps?.class?.toString().includes('__boltQuickAction__') ||
            dataProps?.dataBoltQuickAction === 'true';

          if (!isQuickAction) {
            return <button {...props}>{children}</button>;
          }

          const type =
            (dataProps['data-type'] as string) ?? (dataProps.dataType as string);
          const message =
            (dataProps['data-message'] as string) ??
            (dataProps.dataMessage as string);
          const path =
            (dataProps['data-path'] as string) ?? (dataProps.dataPath as string);
          const href =
            (dataProps['data-href'] as string) ?? (dataProps.dataHref as string);

          const iconClassMap: Record<string, string> = {
            file: 'i-ph:file',
            message: 'i-ph:chats',
            implement: 'i-ph:code',
            link: 'i-ph:link',
          };

          const safeType = typeof type === 'string' ? type : '';
          const iconClass = iconClassMap[safeType] ?? 'i-ph:question';

          return (
            <button
              className="rounded-md justify-center px-3 py-1.5 text-xs bg-bolt-elements-item-backgroundAccent text-bolt-elements-item-contentAccent opacity-90 hover:opacity-100 flex items-center gap-2 cursor-pointer"
              data-type={type}
              data-message={message}
              data-path={path}
              data-href={href}
            >
              <i className={iconClass} /> {children}
            </button>
          );
        },
                data-message={message}
                data-path={path}
                data-href={href}
                onClick={() => {
                  const actions: Record<string, () => void> = {
                    file: () => openArtifactInWorkbench(path),
                    message: () => {
                      if (!append) return;
                      append({
                        id: `quick-action-message-${Date.now()}`,
                        content: [
                          {
                            type: 'text',
                            text: `[Model: ${model}]\n\n[Provider: ${provider?.name}]\n\n${message}`,
                          },
                        ] as any,
                        role: 'user',
                      });
                      console.log('Message appended:', message);
                    },
                    implement: () => {
                      if (!append || !setChatMode) return;
                      setChatMode('build');
                      append({
                        id: `quick-action-implement-${Date.now()}`,
                        content: [
                          {
                            type: 'text',
                            text: `[Model: ${model}]\n\n[Provider: ${provider?.name}]\n\n${message}`,
                          },
                        ] as any,
                        role: 'user',
                      });
                    },
                    link: () => {
                      if (typeof href !== 'string') return;
                      try {
                        const url = new URL(href, window.location.origin);
                        window.open(url.toString(), '_blank', 'noopener,noreferrer');
                      } catch (error) {
                        console.error('Invalid URL:', href, error);
                      }
                    },
                  };
                  const action = actions[type];
                  if (action) {
                    action();
                  }
                }}
              >
                <div className={`text-lg ${iconClass}`} />
                {children}
              </button>
            );
          }

          return <button {...props}>{children}</button>;
        },
      } satisfies Components;
    }, []);

    return (
      <ReactMarkdown
        allowedElements={allowedHTMLElements}
        className={styles.MarkdownContent}
        components={components}
        remarkPlugins={remarkPlugins(limitedMarkdown)}
        rehypePlugins={rehypePlugins(html)}
      >
* This is necessary because artifacts should not be wrapped in code blocks when rendered for rendering action list.
*
* @param content - The markdown content to process
* @returns The processed content with code fence markers removed around artifacts
*
* @example
* // Removes code fences around artifact
* const input = "
