import React, { useState, useEffect } from 'react';
import type { Book } from '../types';

interface BookCoverProps {
  book: Pick<Book, 'title' | 'author' | 'color' | 'coverUrl'>;
  width?: number;
  height?: number;
}

export const BookCover: React.FC<BookCoverProps> = ({ book, width = 64, height = 90 }) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [book.coverUrl]);

  const showImg = Boolean(book.coverUrl) && !imgFailed;
  const fontSize = width >= 90 ? 15 : width >= 64 ? 12 : 10;

  return (
    <div
      className="book-cover"
      style={{
        width,
        height,
        backgroundColor: book.color || '#3A424B',
      }}
    >
      {showImg ? (
        <img
          src={book.coverUrl}
          alt={`《${book.title || '书封'}》封面`}
          crossOrigin={book.coverUrl?.startsWith('http') ? 'anonymous' : undefined}
          onError={() => setImgFailed(true)}
        />
      ) : (
        <div className="book-cover-typo">
          <div
            style={{
              fontSize,
              fontWeight: 700,
              lineHeight: 1.25,
              display: '-webkit-box',
              WebkitLineClamp: 3,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {book.title || '书名'}
          </div>
          <div
            style={{
              fontSize: Math.max(8, fontSize - 3),
              opacity: 0.78,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {book.author || ''}
          </div>
        </div>
      )}
    </div>
  );
};
