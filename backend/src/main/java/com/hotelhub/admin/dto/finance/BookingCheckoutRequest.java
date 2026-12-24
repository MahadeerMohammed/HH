package com.hotelhub.admin.dto.finance;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

public record BookingCheckoutRequest(
    @NotEmpty List<@NotNull UUID> roomIds,
    @NotNull LocalDate checkoutDate,
    @NotNull LocalTime checkoutTime
) {
}
