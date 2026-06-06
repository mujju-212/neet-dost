import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, type TextStyle, type ViewStyle, View } from 'react-native';
import { WebView } from 'react-native-webview';

const LATEX_PATTERN = /(\$\$[\s\S]+?\$\$|\$[^$]+\$|\\\(|\\\)|\\\[|\\\])/;

type LatexTextProps = {
  text: string;
  textStyle?: TextStyle | TextStyle[];
  containerStyle?: ViewStyle | ViewStyle[];
};

type HtmlStyle = {
  fontSize: number;
  lineHeight: number;
  color: string;
  fontWeight: string | number;
  fontStyle: string;
  letterSpacing: number;
  textAlign: string;
  fontFamily: string;
};

function hasLatex(value: string) {
  return LATEX_PATTERN.test(value);
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveHtmlStyle(textStyle?: TextStyle | TextStyle[]): HtmlStyle {
  const resolved = StyleSheet.flatten(textStyle) || {};
  const fontSize = typeof resolved.fontSize === 'number' ? resolved.fontSize : 14;
  const lineHeight = typeof resolved.lineHeight === 'number' ? resolved.lineHeight : Math.round(fontSize * 1.45);
  const color = typeof resolved.color === 'string' ? resolved.color : '#111111';
  const fontWeight = resolved.fontWeight || '400';
  const fontStyle = typeof resolved.fontStyle === 'string' ? resolved.fontStyle : 'normal';
  const letterSpacing = typeof resolved.letterSpacing === 'number' ? resolved.letterSpacing : 0;
  const textAlign = typeof resolved.textAlign === 'string' ? resolved.textAlign : 'left';
  const fontFamily = typeof resolved.fontFamily === 'string' ? resolved.fontFamily : '';

  return {
    fontSize,
    lineHeight,
    color,
    fontWeight,
    fontStyle,
    letterSpacing,
    textAlign,
    fontFamily,
  };
}

function buildHtml(rawText: string, style: HtmlStyle) {
  const escaped = escapeHtml(rawText);
  const fontFamily = style.fontFamily
    ? `${style.fontFamily}, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif`
    : "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" />
    <style>
      html, body {
        margin: 0;
        padding: 0;
        background: transparent;
      }
      body {
        color: ${style.color};
        font-size: ${style.fontSize}px;
        line-height: ${style.lineHeight}px;
        font-weight: ${style.fontWeight};
        font-style: ${style.fontStyle};
        letter-spacing: ${style.letterSpacing}px;
        text-align: ${style.textAlign};
        font-family: ${fontFamily};
      }
      #content {
        padding: 0;
        margin: 0;
        white-space: pre-wrap;
        word-break: break-word;
      }
      .katex-display {
        margin: 0.35em 0;
      }
    </style>
    <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
    <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js"></script>
  </head>
  <body>
    <div id="content">${escaped}</div>
    <script>
      function renderMath() {
        if (!window.renderMathInElement) {
          return;
        }
        window.renderMathInElement(document.body, {
          delimiters: [
            { left: "$$", right: "$$", display: true },
            { left: "$", right: "$", display: false },
            { left: "\\(", right: "\\)", display: false },
            { left: "\\[", right: "\\]", display: true }
          ],
          throwOnError: false
        });
      }
      function postHeight() {
        var height = Math.ceil(document.documentElement.scrollHeight || document.body.scrollHeight || 1);
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(String(height));
        }
      }
      window.addEventListener('load', function() {
        renderMath();
        postHeight();
        setTimeout(postHeight, 50);
        setTimeout(postHeight, 250);
      });
    </script>
  </body>
</html>`;
}

export function LatexText({ text, textStyle, containerStyle }: LatexTextProps) {
  const [height, setHeight] = useState(0);
  const style = useMemo(() => resolveHtmlStyle(textStyle), [textStyle]);
  const html = useMemo(() => buildHtml(text, style), [text, style]);
  const shouldRenderLatex = useMemo(() => hasLatex(text), [text]);

  useEffect(() => {
    setHeight(0);
  }, [text, textStyle]);

  if (!shouldRenderLatex) {
    return <Text style={textStyle}>{text}</Text>;
  }

  return (
    <View style={containerStyle}>
      <WebView
        originWhitelist={['*']}
        source={{ html }}
        onMessage={(event) => {
          const nextHeight = Number(event.nativeEvent.data);
          if (!Number.isNaN(nextHeight) && nextHeight > 0 && nextHeight !== height) {
            setHeight(nextHeight);
          }
        }}
        style={[styles.webView, { height: Math.max(1, height) }]}
        scrollEnabled={false}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  webView: {
    backgroundColor: 'transparent',
  },
});
