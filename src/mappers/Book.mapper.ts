import { BookBuilder, IdentifiableBookBuilder } from "../builders/book.builder";
import { Book, IdentifiableBook } from "../model/book.model";
import { IMapper } from "./IMapper";

export class JSONBookMapper implements IMapper<Record<string, string>, Book> {
    map(data: Record<string, string>): Book {
        return BookBuilder.newBuilder()
        .setBookTitle(data["Book Title"])
        .setAuthor(data["Author"])
        .setGenre(data["Genre"])
        .setFormat(data["Format"])
        .setLanguage(data["Language"])
        .setPublisher(data["Publisher"])
        .setSpecialEdition(data["Special Edition"])
        .setPackaging(data["Packaging"])
        .build();
    }

    reverseMap(data: Book): Record<string, string> {
        return {
            "Book Title": data.getBookTitle(),
            "Author": data.getAuthor(),
            "Genre": data.getGenre(),
            "Format": data.getFormat(),
            "Language": data.getLanguage(),
            "Publisher": data.getPublisher(),
            "Special Edition": data.getSpecialEdition(),
            "Packaging": data.getPackaging()
        };
    }
}

// One row of the book table, as Postgres returns it (snake_case columns).
export interface PostgresBook {
    id: string;
    book_title: string;
    author: string;
    genre: string;
    format: string;
    language: string;
    publisher: string;
    special_edition: string;
    packaging: string;
}

export class PostgresBookMapper implements IMapper<PostgresBook, IdentifiableBook> {
    map(data: PostgresBook): IdentifiableBook {
        return IdentifiableBookBuilder.newBuilder()
            .setBook(
                BookBuilder.newBuilder()
                    .setBookTitle(data.book_title)
                    .setAuthor(data.author)
                    .setGenre(data.genre)
                    .setFormat(data.format)
                    .setLanguage(data.language)
                    .setPublisher(data.publisher)
                    .setSpecialEdition(data.special_edition)
                    .setPackaging(data.packaging)
                    .build(),
            )
            .setId(data.id)
            .build();
    }
    reverseMap(data: IdentifiableBook): PostgresBook {
        return {
            id: data.getId(),
            book_title: data.getBookTitle(),
            author: data.getAuthor(),
            genre: data.getGenre(),
            format: data.getFormat(),
            language: data.getLanguage(),
            publisher: data.getPublisher(),
            special_edition: data.getSpecialEdition(),
            packaging: data.getPackaging(),
        };
    }
}
