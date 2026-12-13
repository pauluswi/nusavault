package com.nusavault.domain;

public class IndexingConflictException extends RuntimeException {
    public IndexingConflictException(String message) {
        super(message);
    }
}
