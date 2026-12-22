package live.common;

import org.springframework.web.bind.annotation.*;

@RestControllerAdvice
public class Errors {
  @ExceptionHandler(org.springframework.dao.DuplicateKeyException.class)
  @ResponseStatus(org.springframework.http.HttpStatus.CONFLICT)
  void duplicate() {}
}
