import { IIdentifiableItem, IItem, ItemCategory } from "./iItem";

export class Book implements IItem {

        private bookTitle: string;
        private author: string;
        private genre: string;
        private format: string;
        private language: string;
        private publisher: string;
        private specialEdition: string;
        private packaging: string;

        constructor(
            bookTitle: string,
            author: string,
            genre: string,
            format: string,
            language: string,
            publisher: string,
            specialEdition: string,
            packaging: string
        ) {
            this.bookTitle = bookTitle;
            this.author = author;
            this.genre = genre;
            this.format = format;
            this.language = language;
            this.publisher = publisher;
            this.specialEdition = specialEdition;
            this.packaging = packaging;
        }

        

        getBookTitle(): string {
            return this.bookTitle;
        }

        getAuthor(): string {
            return this.author;
        }

        getGenre(): string {
            return this.genre;
        }

        getFormat(): string {
            return this.format;
        }

        getLanguage(): string {
            return this.language;
        }

        getPublisher(): string {
            return this.publisher;
        }

        getSpecialEdition(): string {
            return this.specialEdition;
        }

        getPackaging(): string {
            return this.packaging;
        }
    
    getCategory(): ItemCategory {
        return ItemCategory.BOOK;
    }
}
// A Book that has an id, so a repository can store it and find it again.
export class IdentifiableBook extends Book implements IIdentifiableItem {
    constructor(
        private id: string,
        bookTitle: string,
        author: string,
        genre: string,
        format: string,
        language: string,
        publisher: string,
        specialEdition: string,
        packaging: string,
    ) {
        super(bookTitle, author, genre, format, language, publisher, specialEdition, packaging);
    }

    getId(): string {
        return this.id;
    }
}
