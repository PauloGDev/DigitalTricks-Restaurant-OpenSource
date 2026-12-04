package com.ecommerce.digitaltricks.shared.exception;

import com.ecommerce.digitaltricks.shared.dto.ApiErrorDTO;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {
    @ExceptionHandler({org.springframework.dao.OptimisticLockingFailureException.class, org.springframework.dao.DataIntegrityViolationException.class})
    public ResponseEntity<?> handleConflict(Exception ex) { return buildResponse(HttpStatus.CONFLICT, "Registro alterado por outra operação ou já existente. Atualize a tela antes de tentar novamente.", null); }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<?> handleInvalid(IllegalArgumentException ex) { return buildResponse(HttpStatus.BAD_REQUEST, ex.getMessage(), null); }

    @ExceptionHandler(org.springframework.security.access.AccessDeniedException.class)
    public ResponseEntity<?> handleDenied(Exception ex) { return buildResponse(HttpStatus.FORBIDDEN, "Acesso negado", null); }

    @ExceptionHandler(org.springframework.security.core.AuthenticationException.class)
    public ResponseEntity<?> handleAuthentication(Exception ex) { return buildResponse(HttpStatus.UNAUTHORIZED, "Credenciais inválidas", null); }

    // Erros da própria requisição: não são falhas do servidor e não devem virar 500.
    @ExceptionHandler(org.springframework.web.servlet.resource.NoResourceFoundException.class)
    public ResponseEntity<?> handleRotaInexistente(Exception ex) { return buildResponse(HttpStatus.NOT_FOUND, "Endereço não encontrado", null); }

    @ExceptionHandler(org.springframework.web.HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<?> handleMetodo(org.springframework.web.HttpRequestMethodNotSupportedException ex) {
        var resposta = buildResponse(HttpStatus.METHOD_NOT_ALLOWED, "Método não permitido neste endereço", null);
        var metodos = ex.getSupportedHttpMethods();
        return metodos == null || metodos.isEmpty() ? resposta
                : ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED).allow(metodos.toArray(org.springframework.http.HttpMethod[]::new)).body(resposta.getBody());
    }

    @ExceptionHandler(org.springframework.web.HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<?> handleTipoConteudo(Exception ex) { return buildResponse(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Formato de envio não aceito", null); }

    @ExceptionHandler({org.springframework.http.converter.HttpMessageNotReadableException.class,
            org.springframework.web.bind.MissingServletRequestParameterException.class,
            org.springframework.web.bind.MissingRequestHeaderException.class,
            org.springframework.web.method.annotation.MethodArgumentTypeMismatchException.class})
    public ResponseEntity<?> handleRequisicaoInvalida(Exception ex) { return buildResponse(HttpStatus.BAD_REQUEST, "Requisição inválida", null); }

    @ExceptionHandler(NotFoundException.class)
    public ResponseEntity<?> handleNotFound(NotFoundException ex) {
        return buildResponse(HttpStatus.NOT_FOUND, ex.getMessage(), null);
    }

    @ExceptionHandler(BadRequestException.class)
    public ResponseEntity<?> handleBadRequest(BadRequestException ex) {
        return buildResponse(HttpStatus.BAD_REQUEST, ex.getMessage(), null);
    }

    @ExceptionHandler(ForbiddenException.class)
    public ResponseEntity<?> handleForbidden(ForbiddenException ex) {
        return buildResponse(HttpStatus.FORBIDDEN, ex.getMessage(), null);
    }

    @ExceptionHandler(com.ecommerce.digitaltricks.plano.PlanoInsuficienteException.class)
    public ResponseEntity<?> handlePlano(com.ecommerce.digitaltricks.plano.PlanoInsuficienteException ex) {
        return buildResponse(HttpStatus.FORBIDDEN, ex.getMessage(), Map.of("codigo", "PLANO", "recurso", ex.recurso.name(), "planoNecessario", ex.recurso.minimo.name()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<?> handleValidation(MethodArgumentNotValidException ex) {
        Map<String, String> fields = new HashMap<>();

        for (FieldError error : ex.getBindingResult().getFieldErrors()) {
            fields.put(error.getField(), error.getDefaultMessage());
        }

        return buildResponse(HttpStatus.BAD_REQUEST, "Erro de validação", fields);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<?> handleGeneric(Exception ex) {
        return buildResponse(HttpStatus.INTERNAL_SERVER_ERROR, "Erro interno do servidor", null);
    }

    private ResponseEntity<Map<String, Object>> buildResponse(HttpStatus status, String message, Object details) {
        Map<String, Object> body = new HashMap<>();
        body.put("status", status.value());
        body.put("error", status.getReasonPhrase());
        body.put("message", message);
        body.put("timestamp", LocalDateTime.now());
        body.put("details", details == null ? Map.of() : details);

        return ResponseEntity.status(status).body(body);
    }

    @ExceptionHandler(CupomValidacaoException.class)
    public ResponseEntity<ApiErrorDTO> handleCupomValidacaoException(CupomValidacaoException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(
                new ApiErrorDTO(
                        400,
                        "Bad Request",
                        ex.getCode(),
                        ex.getMessage(),
                        LocalDateTime.now(),
                        ex.getReasons(),
                        ex.getDetails()
                )
        );
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ApiErrorDTO> handleResponseStatusException(ResponseStatusException ex) {
        HttpStatus status = HttpStatus.valueOf(ex.getStatusCode().value());

        return ResponseEntity.status(status).body(
                new ApiErrorDTO(
                        status.value(),
                        status.getReasonPhrase(),
                        "GENERIC_ERROR",
                        ex.getReason() != null ? ex.getReason() : "Erro na requisição",
                        LocalDateTime.now(),
                        List.of(),
                        Map.of()
                )
        );
    }

    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<ApiErrorDTO> handleRuntimeException(RuntimeException ex) {
        String msg = ex.getMessage() != null ? ex.getMessage() : "Erro interno";
        HttpStatus status = HttpStatus.INTERNAL_SERVER_ERROR;

        if (msg.contains("MercadoPago API error")) {
            status = HttpStatus.BAD_REQUEST;
        }

        Map<String, Object> rootCauseMap = ex.getCause() != null && ex.getCause().getMessage() != null
                ? Map.of("rootCause", ex.getCause().getMessage())
                : Map.of();

        return ResponseEntity.status(status).body(
                new ApiErrorDTO(
                        status.value(),
                        status.getReasonPhrase(),
                        "RUNTIME_ERROR",
                        msg,
                        LocalDateTime.now(),
                        List.of(),
                        rootCauseMap
                )
        );
    }
}
