package live.security;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.util.*;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.*;

@Configuration
public class Security {
  @Bean
  SecretKeySpec key(@Value("${JWT_SECRET}") String secret) {
    if (secret.length() < 32) throw new IllegalArgumentException("JWT_SECRET too short");
    return new SecretKeySpec(
        secret.getBytes(java.nio.charset.StandardCharsets.UTF_8), "HmacSHA256");
  }

  @Bean
  JwtEncoder encoder(SecretKeySpec key) {
    return new NimbusJwtEncoder(new ImmutableSecret<>(key));
  }

  @Bean
  BCryptPasswordEncoder bcrypt() {
    return new BCryptPasswordEncoder(11);
  }

  @Bean
  SecurityFilterChain chain(
      HttpSecurity http,
      SecretKeySpec key,
      @Value("${FRONTEND_URL:http://localhost:5173}") String origin)
      throws Exception {
    var cors = new CorsConfiguration();
    cors.setAllowedOrigins(List.of(origin));
    cors.setAllowedHeaders(List.of("Authorization", "Content-Type"));
    cors.setAllowedMethods(List.of("GET", "POST"));
    return http.csrf(c -> c.disable())
        .cors(c -> c.configurationSource(r -> cors))
        .sessionManagement(c -> c.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .authorizeHttpRequests(
            c ->
                c.requestMatchers("/api/auth/*", "/ws", "/error")
                    .permitAll()
                    .requestMatchers("/api/matches/demo/predictions")
                    .authenticated()
                    .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/**")
                    .permitAll()
                    .requestMatchers("/api/matches/*/simulate")
                    .hasAuthority("SCOPE_ADMIN")
                    .anyRequest()
                    .authenticated())
        .oauth2ResourceServer(
            c -> c.jwt(j -> j.decoder(NimbusJwtDecoder.withSecretKey(key).build())))
        .build();
  }
}
