package com.theringcorrupts.live1907
import org.junit.Assert.*
import org.junit.Test
class EditorialFrenchTest {
    @Test fun exactEditorialCopyIsAvailableOffline(){
        val text="Fàbregas enters Premier League Hall of Fame"
        assertEquals(NewsField("Fàbregas entre au Hall of Fame de la Premier League","fr"),EditorialFrench.lookup(text,"1907 Live","fr"))
        assertNull(EditorialFrench.lookup(text,"RSS","fr"))
        assertNull(EditorialFrench.lookup(text,"1907 Live","de"))
        assertNull(EditorialFrench.lookup(text,"1907 Live","fr",true))
        assertNull(EditorialFrench.lookup(text+" revised","1907 Live","fr"))
    }
}
